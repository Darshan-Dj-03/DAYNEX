import './env.js';
import express from 'express';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { db, workspace, getDay, copyNodes, award, dateInZone, type CopyNode } from './core.js';
import { authMiddleware, currentWorkspaceId, firebaseAuthEnabled, firebaseProjectId } from './auth.js';
import { startWorker, workerStatus } from './worker.js';
import { quests } from './quests.js';
import { randomUUID } from 'node:crypto';
import { sendTelegram, telegramConfigured } from './telegram.js';
import { showWindowsNotification, windowsAvailable } from './windows.js';
import {
  pushConfigured,
  readSubscriptions,
  sendWebPushToWorkspace,
  vapidPublicKey,
  type StoredPushSubscription,
} from './push.js';

const app = express();
app.use(express.json({ limit: '1mb' }));

// CORS support for cross-origin frontends (e.g. Vercel calling Render directly).
const allowedOrigins = new Set(
  (process.env.ALLOWED_ORIGINS ?? '')
    .split(',')
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter(Boolean),
);
app.use((req, res, next) => {
  const origin = req.headers.origin?.replace(/\/+$/, '');
  if (origin && allowedOrigins.has(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,DELETE,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization');
  }
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  next();
});

// Public health check for Render and uptime monitors.
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'daynex-api' });
});

const route =
  (fn: (req: express.Request, res: express.Response) => Promise<unknown>) =>
  (req: express.Request, res: express.Response, next: express.NextFunction) => {
    fn(req, res).catch(next);
  };

// Public auth status endpoint so frontend can inspect server verification state.
app.get('/api/auth/config', (_req, res) => {
  res.json({
    firebaseAuthRequired: firebaseAuthEnabled(),
    projectId: firebaseProjectId() || null,
  });
});

// Protect all other /api routes (verifies Firebase ID token when FIREBASE_PROJECT_ID is set).
app.use('/api', authMiddleware);

const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((s) => !Number.isNaN(Date.parse(s + 'T12:00:00Z')), 'Invalid date');
const nodeSchema = z.object({
  title: z.string().min(1).max(120),
  description: z.string().max(2000).default(''),
  start: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
    .default('09:00'),
  end: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
    .default('10:00'),
  category: z.string().max(40).default('Personal'),
  color: z.string().max(30).default('violet'),
  priority: z.enum(['Low', 'Medium', 'High']).default('Medium'),
  completed: z.boolean().default(false),
  recurring: z.boolean().default(false),
  x: z.number().default(0),
  y: z.number().default(0),
  parentId: z.string().nullable().optional(),
});
const taskSchema = z.object({
  activityId: z.string().nullable().optional(),
  title: z.string().min(1).max(160),
  description: z.string().max(2000).default(''),
  dueAt: z.string().datetime().nullable().optional(),
  remindAt: z.string().datetime().nullable().optional(),
  priority: z.enum(['Low', 'Medium', 'High']).default('Medium'),
  category: z.string().max(40).default('Personal'),
  tags: z.array(z.string().max(30)).default([]),
  recurrence: z.enum(['None', 'Daily', 'Weekly']).default('None'),
  completed: z.boolean().default(false),
});

app.get(
  '/api/bootstrap',
  route(async (_q, r) => {
    const w = await workspace();
    const [tasks, sessions, xp, rewards, templates] = await Promise.all([
      db.task.findMany({ where: { workspaceId: w.id }, orderBy: { createdAt: 'desc' } }),
      db.focusSession.findMany({ where: { workspaceId: w.id }, orderBy: { completedAt: 'desc' } }),
      db.xp.findMany({ where: { workspaceId: w.id } }),
      db.reward.findMany({ where: { workspaceId: w.id } }),
      db.template.findMany({ where: { workspaceId: w.id }, include: { nodes: true } }),
    ]);
    r.json({ workspace: w, today: dateInZone(new Date(), w.timezone), tasks, sessions, xp, rewards, templates });
  }),
);

app.get(
  '/api/days/:date',
  route(async (q, r) => r.json(await getDay(dateSchema.parse(q.params.date)))),
);

app.post(
  '/api/days/:date/nodes',
  route(async (q, r) => {
    const d = await getDay(dateSchema.parse(q.params.date));
    const data = nodeSchema.parse(q.body);
    if (data.parentId && !d.nodes.some((n) => n.id === data.parentId)) {
      throw new Error('Parent must belong to this day');
    }
    r.json(await db.node.create({ data: { ...data, x: q.body.x ?? 330, y: q.body.y ?? d.nodes.length * 155, dayId: d.id } }));
  }),
);

app.patch(
  '/api/nodes/:id',
  route(async (q, r) => {
    const wid = currentWorkspaceId();
    const n = await db.node.findFirstOrThrow({ where: { id: q.params.id, day: { workspaceId: wid } } });
    const data = nodeSchema.partial().parse(q.body);
    if (data.parentId) {
      const p = await db.node.findFirst({ where: { id: data.parentId, dayId: n.dayId } });
      if (!p || p.id === n.id) throw new Error('Invalid parent');
      let cursor: typeof p | null = p;
      const seen = new Set([n.id]);
      while (cursor) {
        if (seen.has(cursor.id)) throw new Error('Circular connection');
        seen.add(cursor.id);
        cursor = cursor.parentId ? await db.node.findUnique({ where: { id: cursor.parentId } }) : null;
      }
    }
    r.json(
      await db.$transaction(async (tx) => {
        const out = await tx.node.update({ where: { id: n.id }, data });
        if (data.completed && !n.completed) await award(tx, 'node:' + n.id, 15);
        return out;
      }),
    );
  }),
);

app.delete(
  '/api/nodes/:id',
  route(async (q, r) => {
    const wid = currentWorkspaceId();
    const n = await db.node.findFirstOrThrow({ where: { id: q.params.id, day: { workspaceId: wid } } });
    await db.node.delete({ where: { id: n.id } });
    r.json({ ok: true });
  }),
);

app.post(
  '/api/tasks',
  route(async (q, r) => {
    const d = taskSchema.parse(q.body);
    const w = await workspace();
    if (d.activityId) {
      await db.node.findFirstOrThrow({ where: { id: d.activityId, day: { workspaceId: w.id } } });
    }
    r.json(await db.task.create({ data: { ...d, workspaceId: w.id } }));
  }),
);

app.patch(
  '/api/tasks/:id',
  route(async (q, r) => {
    const wid = currentWorkspaceId();
    const old = await db.task.findFirstOrThrow({ where: { id: q.params.id, workspaceId: wid } });
    const data = taskSchema.partial().parse(q.body);
    if (data.activityId) {
      await db.node.findFirstOrThrow({ where: { id: data.activityId, day: { workspaceId: wid } } });
    }
    r.json(
      await db.$transaction(async (tx) => {
        const t = await tx.task.update({ where: { id: old.id }, data });
        if (data.completed && !old.completed) await award(tx, 'task:' + old.id, 10);
        return t;
      }),
    );
  }),
);

app.delete(
  '/api/tasks/:id',
  route(async (q, r) => {
    const wid = currentWorkspaceId();
    await db.task.deleteMany({ where: { id: q.params.id, workspaceId: wid } });
    r.json({ ok: true });
  }),
);

app.post(
  '/api/templates',
  route(async (q, r) => {
    const wid = currentWorkspaceId();
    const name = z.string().trim().min(1).max(80).parse(q.body.name);
    const d = await getDay(dateSchema.parse(q.body.date));
    const existing = await db.template.findFirst({ where: { workspaceId: wid, name } });
    if (existing) {
      throw new Error(`A template named "${name}" already exists.`);
    }
    r.json(
      await db.$transaction(async (tx) => {
        const t = await tx.template.create({ data: { workspaceId: wid, name } });
        await copyNodes(tx, d.nodes, { templateId: t.id });
        return t;
      }),
    );
  }),
);

app.delete(
  '/api/templates/:id',
  route(async (q, r) => {
    const w = await workspace();
    const tpl = await db.template.findFirstOrThrow({ where: { id: q.params.id, workspaceId: w.id } });
    const s = (w.settings ?? {}) as Record<string, unknown>;
    const a = { ...((s.assignments as Record<string, string>) ?? {}) };
    let changed = false;
    for (const [k, v] of Object.entries(a)) {
      if (v === tpl.id) {
        delete a[k];
        changed = true;
      }
    }
    await db.$transaction(async (tx) => {
      await tx.template.delete({ where: { id: tpl.id } });
      if (changed) {
        await tx.workspace.update({ where: { id: w.id }, data: { settings: { ...s, assignments: a } } });
      }
    });
    r.json({ ok: true });
  }),
);

app.post(
  '/api/days/:date/copy',
  route(async (q, r) => {
    const wid = currentWorkspaceId();
    const d = await getDay(dateSchema.parse(q.params.date));
    let nodes: CopyNode[];
    if (q.body.templateId) {
      nodes = (
        await db.template.findFirstOrThrow({
          where: { id: q.body.templateId, workspaceId: wid },
          include: { nodes: true },
        })
      ).nodes;
    } else if (q.body.from) {
      nodes = (await getDay(dateSchema.parse(q.body.from))).nodes;
    } else {
      nodes = [];
    }
    r.json(
      await db.$transaction(async (tx) => {
        await tx.node.deleteMany({ where: { dayId: d.id } });
        await copyNodes(tx, nodes, { dayId: d.id });
        return tx.day.findUniqueOrThrow({ where: { id: d.id }, include: { nodes: true } });
      }),
    );
  }),
);

app.post(
  '/api/assignments',
  route(async (q, r) => {
    const w = await workspace();
    const parsed = z
      .object({
        templateId: z.string().nullable().optional(),
        weekdays: z.array(z.number().int().min(0).max(6)).optional(),
        map: z.record(z.string().regex(/^[0-6]$/), z.string().nullable()).optional(),
      })
      .parse(q.body);
    const s = (w.settings ?? {}) as Record<string, unknown>;
    const a = { ...((s.assignments as Record<string, string>) ?? {}) };

    if (parsed.map) {
      const validIds = new Set(
        (await db.template.findMany({ where: { workspaceId: w.id }, select: { id: true } })).map((t) => t.id),
      );
      for (const [dayKey, tplId] of Object.entries(parsed.map)) {
        if (!tplId) {
          delete a[dayKey];
        } else {
          if (!validIds.has(tplId)) throw new Error('Template not found');
          a[dayKey] = tplId;
        }
      }
    } else if (parsed.weekdays?.length) {
      if (parsed.templateId) {
        await db.template.findFirstOrThrow({ where: { id: parsed.templateId, workspaceId: w.id } });
        for (const day of parsed.weekdays) a[String(day)] = parsed.templateId;
      } else {
        for (const day of parsed.weekdays) delete a[String(day)];
      }
    }

    r.json(await db.workspace.update({ where: { id: w.id }, data: { settings: { ...s, assignments: a } } }));
  }),
);

app.post(
  '/api/focus',
  route(async (q, r) => {
    const data = z
      .object({
        minutes: z.number().int().min(1).max(240),
        notes: z.string().max(1000).default(''),
        activityId: z.string().nullable().optional(),
        sessionKey: z.string().uuid(),
      })
      .parse(q.body);
    const w = await workspace();
    if (data.activityId) {
      await db.node.findFirstOrThrow({ where: { id: data.activityId, day: { workspaceId: w.id } } });
    }
    r.json(
      await db.$transaction(async (tx) => {
        const source = 'focus:' + data.sessionKey;
        const existing = await tx.xp.findUnique({ where: { workspaceId_source: { workspaceId: w.id, source } } });
        if (existing) return { ok: true };
        const s = await tx.focusSession.create({
          data: { workspaceId: w.id, minutes: data.minutes, notes: data.notes, activityId: data.activityId },
        });
        await award(tx, source, 20);
        return s;
      }),
    );
  }),
);

app.post(
  '/api/rewards',
  route(async (q, r) => {
    const data = z.object({ title: z.string().min(1).max(100), cost: z.number().int().min(1).max(100000) }).parse(q.body);
    const w = await workspace();
    r.json(await db.reward.create({ data: { ...data, workspaceId: w.id } }));
  }),
);

app.post(
  '/api/rewards/:id/redeem',
  route(async (q, r) => {
    const wid = currentWorkspaceId();
    r.json(
      await db.$transaction(
        async (tx) => {
          const reward = await tx.reward.findFirstOrThrow({
            where: { id: q.params.id, workspaceId: wid, redeemedAt: null },
          });
          const sum = await tx.xp.aggregate({ where: { workspaceId: wid }, _sum: { amount: true } });
          if ((sum._sum.amount ?? 0) < reward.cost) throw new Error('Not enough XP');
          await award(tx, 'redeem:' + reward.id, -reward.cost);
          return tx.reward.update({ where: { id: reward.id }, data: { redeemedAt: new Date() } });
        },
        { isolationLevel: 'Serializable' },
      ),
    );
  }),
);

app.patch(
  '/api/settings',
  route(async (q, r) => {
    const data = z
      .object({
        name: z.string().min(1).max(80).optional(),
        timezone: z.string().optional(),
        settings: z.record(z.unknown()).optional(),
      })
      .parse(q.body);
    if (data.timezone) new Intl.DateTimeFormat('en', { timeZone: data.timezone }).format();
    const w = await workspace();
    r.json(
      await db.workspace.update({
        where: { id: w.id },
        data: {
          ...data,
          settings: data.settings ? ({ ...(w.settings as object), ...data.settings } as object) : undefined,
        },
      }),
    );
  }),
);

app.get(
  '/api/quests',
  route(async (_q, r) => r.json(await quests())),
);

app.post(
  '/api/quests/:id/claim',
  route(async (q, r) => {
    const quest = (await quests()).find((x) => x.id === q.params.id);
    if (!quest || quest.progress < quest.target || quest.claimed) {
      throw new Error('Quest is not available to claim');
    }
    await db.$transaction(async (tx) => {
      await award(tx, 'quest:' + quest.id + ':' + quest.period, quest.reward);
    });
    r.json({ ok: true });
  }),
);

app.get(
  '/api/analytics',
  route(async (_q, r) => {
    const w = await workspace();
    const [days, sessions, tasks] = await Promise.all([
      db.day.findMany({ where: { workspaceId: w.id }, include: { nodes: true }, orderBy: { date: 'asc' } }),
      db.focusSession.findMany({ where: { workspaceId: w.id } }),
      db.task.findMany({ where: { workspaceId: w.id } }),
    ]);
    r.json({
      days,
      sessions,
      tasks,
      today: dateInZone(new Date(), w.timezone),
      timezone: w.timezone,
      focusTarget: Number((w.settings as Record<string, unknown>).focusTarget ?? 120),
    });
  }),
);

let lastDesktopPoll: string | null = null;

app.get(
  '/api/notifications/status',
  route(async (_q, r) => {
    const w = await workspace();
    const settings = w.settings as Record<string, unknown>;
    const recent = await db.delivery.findMany({
      where: { event: { workspaceId: w.id } },
      include: { event: true },
      orderBy: { nextAttempt: 'desc' },
      take: 12,
    });
    r.json({
      pushConfigured: pushConfigured(),
      pushEnabled: settings.pushEnabled !== false,
      pushDeviceCount: readSubscriptions(settings).length,
      telegramConfigured: telegramConfigured(),
      telegramEnabled: settings.telegramEnabled !== false,
      windowsEnabled: settings.windowsEnabled !== false,
      windowsAvailable: windowsAvailable(),
      lastDesktopPoll,
      worker: workerStatus(),
      recent: recent.map((d) => ({
        channel: d.channel,
        status: d.status,
        attempts: d.attempts,
        title: d.event.title,
        dueAt: d.event.dueAt,
      })),
    });
  }),
);

app.get(
  '/api/push/public-key',
  route(async (_q, r) => {
    r.json({ configured: pushConfigured(), publicKey: pushConfigured() ? vapidPublicKey() : null });
  }),
);

app.post(
  '/api/push/subscribe',
  route(async (q, r) => {
    const subSchema = z.object({
      endpoint: z.string().url().max(2048),
      keys: z.object({
        p256dh: z.string().min(10).max(512),
        auth: z.string().min(6).max(512),
      }),
      deviceLabel: z.string().max(100).optional(),
    });
    const sub = subSchema.parse(q.body);
    const w = await workspace();
    const settings = (w.settings ?? {}) as Record<string, unknown>;
    const existing = readSubscriptions(settings).filter((s) => s.endpoint !== sub.endpoint);
    const next: StoredPushSubscription[] = [
      ...existing.slice(-9),
      {
        endpoint: sub.endpoint,
        keys: sub.keys,
        deviceLabel: sub.deviceLabel,
        createdAt: new Date().toISOString(),
      },
    ];
    await db.workspace.update({
      where: { id: w.id },
      data: { settings: { ...settings, pushEnabled: true, pushSubscriptions: next } },
    });
    r.json({ ok: true, count: next.length });
  }),
);

app.post(
  '/api/push/unsubscribe',
  route(async (q, r) => {
    const { endpoint } = z.object({ endpoint: z.string().url() }).parse(q.body);
    const w = await workspace();
    const settings = (w.settings ?? {}) as Record<string, unknown>;
    const next = readSubscriptions(settings).filter((s) => s.endpoint !== endpoint);
    await db.workspace.update({
      where: { id: w.id },
      data: { settings: { ...settings, pushSubscriptions: next } },
    });
    r.json({ ok: true, count: next.length });
  }),
);

app.post(
  '/api/notifications/test/push',
  route(async (_q, r) => {
    const w = await workspace();
    const settings = (w.settings ?? {}) as Record<string, unknown>;
    if (settings.pushEnabled === false) {
      throw new Error('Enable mobile/browser push notifications and save settings first.');
    }
    const subs = readSubscriptions(settings);
    if (!subs.length) {
      throw new Error('No subscribed device yet. Click "Enable on this device" first.');
    }
    const sampleTime = new Intl.DateTimeFormat('en-US', {
      timeZone: w.timezone,
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    }).format(new Date());
    const result = await sendWebPushToWorkspace(w.id, {
      title: 'Daynex test reminder',
      body: `${sampleTime} · Your scheduled alerts will appear here`,
      url: '/',
      tag: 'daynex-test',
    });
    if (result.sent === 0) {
      throw new Error('Could not reach your device push service. Try disabling and re-enabling alerts on this device.');
    }
    r.json({ ok: true, ...result });
  }),
);

app.post(
  '/api/notifications/test/telegram',
  route(async (_q, r) => {
    const w = await workspace();
    if ((w.settings as Record<string, unknown>).telegramEnabled === false) {
      throw new Error('Enable Telegram notifications and save settings first.');
    }
    await sendTelegram('DAYNEX · Telegram test notification');
    r.json({ ok: true });
  }),
);

app.post(
  '/api/notifications/test/windows',
  route(async (_q, r) => {
    const w = await workspace();
    if ((w.settings as Record<string, unknown>).windowsEnabled === false) {
      throw new Error('Enable Windows notifications and save settings first.');
    }
    await showWindowsNotification('Windows test notification');
    const event = await db.notificationEvent.create({
      data: {
        workspaceId: w.id,
        key: 'test:' + randomUUID(),
        title: 'DAYNEX Windows test notification',
        dueAt: new Date(),
        deliveries: { create: { channel: 'windows', status: 'delivered' } },
      },
    });
    r.json({ ok: true, id: event.id });
  }),
);

app.get(
  '/api/desktop/pending',
  route(async (_q, r) => {
    lastDesktopPoll = new Date().toISOString();
    if (windowsAvailable()) return r.json([]);
    const w = await workspace();
    if ((w.settings as Record<string, unknown>).windowsEnabled === false) return r.json([]);
    const deliveries = await db.delivery.findMany({
      where: { channel: 'windows', status: 'pending', event: { workspaceId: w.id, dueAt: { lte: new Date() } } },
      include: { event: true },
      take: 50,
    });
    r.json(deliveries.map((d) => ({ id: d.id, title: d.event.title })));
  }),
);

app.post(
  '/api/desktop/:id/ack',
  route(async (q, r) => {
    const wid = currentWorkspaceId();
    await db.delivery.updateMany({
      where: { id: q.params.id, channel: 'windows', event: { workspaceId: wid } },
      data: { status: 'delivered' },
    });
    r.json({ ok: true });
  }),
);

if (!process.env.VERCEL) {
  const webDir = fileURLToPath(new URL('../../web/dist/', import.meta.url));
  if (existsSync(webDir)) app.use(express.static(webDir));
}

app.use((err: unknown, _q: express.Request, r: express.Response, _n: express.NextFunction) => {
  const e = err as Error;
  r.status(400).json({ error: e instanceof z.ZodError ? e.issues.map((i) => i.message).join(', ') : e.message });
});

if (!process.env.VERCEL) {
  const port = Number(process.env.PORT ?? 3001);
  const host = process.env.HOST ?? '0.0.0.0';
  app.listen(port, host, () => {
    console.log(
      `DAYNEX API listening on ${host}:${port}` +
        (firebaseAuthEnabled() ? ' (Firebase auth required)' : ' (local mode)'),
    );
    startWorker();
  });
}

export default app;
