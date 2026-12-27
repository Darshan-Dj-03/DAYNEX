import { db, workspace, dateInZone, zonedTime, getDay } from './core.js';
import { currentWorkspaceId, runWithWorkspace } from './auth.js';
import { sendTelegram, telegramConfigured } from './telegram.js';
import { showWindowsNotification, windowsAvailable } from './windows.js';

let lastTick: string | null = null;
let workerHealthy = false;
export function workerStatus() {
  return { lastTick, healthy: workerHealthy };
}

async function event(key: string, title: string, dueAt: Date) {
  const wid = currentWorkspaceId();
  const existing = await db.notificationEvent.upsert({
    where: { workspaceId_key: { workspaceId: wid, key } },
    create: { workspaceId: wid, key, title, dueAt },
    update: { title, dueAt },
  });
  const w = await workspace();
  const settings = w.settings as Record<string, unknown>;
  for (const channel of ['telegram', 'windows'].filter((c) => settings[c + 'Enabled'] !== false)) {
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
        await event('node:' + n.id + ':' + today + ':' + n.start, n.title, due);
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
        await event('task:' + t.id + ':' + due.toISOString(), t.title, due);
      }
    }
    if (telegramConfigured() && (w.settings as Record<string, unknown>).telegramEnabled !== false) {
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
    if (windowsAvailable() && (w.settings as Record<string, unknown>).windowsEnabled !== false) {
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
