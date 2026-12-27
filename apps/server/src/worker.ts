import { db, workspace, dateInZone, zonedTime, getDay } from './core.js';
import { currentWorkspaceId, runWithWorkspace } from './auth.js';
import { sendTelegram, telegramConfigured } from './telegram.js';
import { showWindowsNotification, windowsAvailable } from './windows.js';
import { pushConfigured, readSubscriptions, sendWebPushToWorkspace } from './push.js';

let lastTick: string | null = null;
let workerHealthy = false;
export function workerStatus() {
  return { lastTick, healthy: workerHealthy };
}

function formatClock(hhmm: string): string {
  const [h, m] = hhmm.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`;
}

function formatTimeInZone(date: Date, zone: string): string {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: zone,
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(date);
}

function splitTitleBody(fullTitle: string): { title: string; body: string } {
  const sep = fullTitle.indexOf(' · ');
  if (sep === -1) return { title: fullTitle, body: 'Scheduled reminder' };
  return {
    title: fullTitle.slice(0, sep),
    body: fullTitle.slice(sep + 3),
  };
}

async function event(key: string, title: string, dueAt: Date) {
  const wid = currentWorkspaceId();
  const existing = await db.notificationEvent.upsert({
    where: { workspaceId_key: { workspaceId: wid, key } },
    create: { workspaceId: wid, key, title, dueAt },
    update: { title, dueAt },
  });
  const w = await workspace();
  const settings = (w.settings ?? {}) as Record<string, unknown>;
  const hasPush = pushConfigured() && readSubscriptions(settings).length > 0 && settings.pushEnabled !== false;
  const channels = ['telegram', 'windows'].filter((c) => settings[c + 'Enabled'] !== false);
  if (hasPush) channels.push('push');

  for (const channel of channels) {
    await db.delivery.upsert({
      where: { eventId_channel: { eventId: existing.id, channel } },
      create: { eventId: existing.id, channel },
      update: {},
    });
  }
}

async function tickWorkspace(workspaceId: string) {
  await runWithWorkspace(workspaceId, async () => {
    const w = await workspace();
    const now = new Date();
    const today = dateInZone(now, w.timezone);
    const day = await getDay(today);

    for (const n of day.nodes) {
      const due = zonedTime(today, n.start, w.timezone);
      if (!n.completed && due <= now && now.getTime() - due.getTime() < 15 * 60000) {
        const range = `${formatClock(n.start)} – ${formatClock(n.end)}`;
        const detail = n.category ? `${range} · ${n.category}` : range;
        await event('node:' + n.id + ':' + today + ':' + n.start, `${n.title} · ${detail}`, due);
      }
    }

    const tasks = await db.task.findMany({
      where: { workspaceId: w.id, completed: false, OR: [{ remindAt: { not: null } }, { dueAt: { not: null } }] },
    });
    for (const t of tasks) {
      const base = t.remindAt ?? t.dueAt;
      if (!base) continue;
      let due = base;
      if (t.recurrence !== 'None') {
        const baseDate = dateInZone(base, w.timezone);
        const days = Math.round((Date.parse(today + 'T12:00:00Z') - Date.parse(baseDate + 'T12:00:00Z')) / 86400000);
        if (days < 0 || (t.recurrence === 'Weekly' && days % 7 !== 0)) continue;
        const time = new Intl.DateTimeFormat('en-GB', {
          timeZone: w.timezone,
          hour: '2-digit',
          minute: '2-digit',
          hourCycle: 'h23',
        }).format(base);
        due = zonedTime(today, time, w.timezone);
      }
      if (due <= now && now.getTime() - due.getTime() < 24 * 3600000) {
        const timeStr = formatTimeInZone(due, w.timezone);
        const detail = t.category ? `${timeStr} · ${t.category}` : timeStr;
        await event('task:' + t.id + ':' + due.toISOString(), `${t.title} · ${detail}`, due);
      }
    }

    const settings = (w.settings ?? {}) as Record<string, unknown>;

    if (pushConfigured() && settings.pushEnabled !== false && readSubscriptions(settings).length > 0) {
      const deliveries = await db.delivery.findMany({
        where: {
          channel: 'push',
          status: 'pending',
          nextAttempt: { lte: now },
          event: { workspaceId: w.id, dueAt: { lte: now } },
        },
        include: { event: true },
        take: 30,
      });
      for (const d of deliveries) {
        try {
          const { title, body } = splitTitleBody(d.event.title);
          const result = await sendWebPushToWorkspace(w.id, {
            title,
            body,
            url: '/',
            tag: d.event.key,
          });
          if (result.sent > 0) {
            await db.delivery.update({ where: { id: d.id }, data: { status: 'delivered' } });
          } else {
            throw new Error('No push devices reached');
          }
        } catch {
          await db.delivery.update({
            where: { id: d.id },
            data: {
              attempts: { increment: 1 },
              nextAttempt: new Date(Date.now() + Math.min(3600000, 30000 * 2 ** Math.min(d.attempts, 7))),
            },
          });
        }
      }
    }

    if (telegramConfigured() && settings.telegramEnabled !== false) {
      const deliveries = await db.delivery.findMany({
        where: {
          channel: 'telegram',
          status: 'pending',
          nextAttempt: { lte: now },
          event: { workspaceId: w.id, dueAt: { lte: now } },
        },
        include: { event: true },
        take: 30,
      });
      for (const d of deliveries) {
        try {
          await sendTelegram('DAYNEX · ' + d.event.title);
          await db.delivery.update({ where: { id: d.id }, data: { status: 'delivered' } });
        } catch {
          await db.delivery.update({
            where: { id: d.id },
            data: { attempts: { increment: 1 }, nextAttempt: new Date(Date.now() + Math.min(3600000, 30000 * 2 ** Math.min(d.attempts, 7))) },
          });
        }
      }
    }

    if (windowsAvailable() && settings.windowsEnabled !== false) {
      const deliveries = await db.delivery.findMany({
        where: {
          channel: 'windows',
          status: 'pending',
          nextAttempt: { lte: now },
          event: { workspaceId: w.id, dueAt: { lte: now } },
        },
        include: { event: true },
        take: 5,
      });
      await Promise.all(
        deliveries.map(async (d) => {
          try {
            await showWindowsNotification(d.event.title);
            await db.delivery.update({ where: { id: d.id }, data: { status: 'delivered' } });
          } catch {
            await db.delivery.update({
              where: { id: d.id },
              data: { attempts: { increment: 1 }, nextAttempt: new Date(Date.now() + Math.min(3600000, 30000 * 2 ** Math.min(d.attempts, 7))) },
            });
          }
        }),
      );
    }
  });
}

let busy = false;
async function tick() {
  if (busy) return;
  busy = true;
  try {
    const workspaces = await db.workspace.findMany({ select: { id: true } });
    const ids = workspaces.length ? workspaces.map((w) => w.id) : ['local'];
    for (const id of ids) {
      await tickWorkspace(id);
    }
    workerHealthy = true;
    lastTick = new Date().toISOString();
  } catch (e) {
    workerHealthy = false;
    console.error('Notification worker:', e instanceof Error ? e.message : 'unavailable');
  } finally {
    busy = false;
  }
}

export function startWorker() {
  void tick();
  setInterval(() => void tick(), Number(process.env.WORKER_INTERVAL_MS ?? 30000)).unref();
}
