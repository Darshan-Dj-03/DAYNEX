import { PrismaClient, Prisma } from '@prisma/client';
import { currentUser, currentWorkspaceId } from './auth.js';

export const db = new PrismaClient();

export async function workspace() {
  const id = currentWorkspaceId();
  const user = currentUser();
  const defaultName = user?.name?.trim() || 'My workspace';
  return db.workspace.upsert({
    where: { id },
    create: { id, name: defaultName },
    update: {},
  });
}

export function dateInZone(date: Date, zone: string) {
  const p = new Intl.DateTimeFormat('en-CA', {
    timeZone: zone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const get = (k: string) => p.find((x) => x.type === k)?.value ?? '';
  return get('year') + '-' + get('month') + '-' + get('day');
}

export function shiftDate(date: string, n: number) {
  const d = new Date(date + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function zonedTime(date: string, time: string, zone: string) {
  const target = Date.parse(date + 'T' + time + ':00Z');
  let guess = target;
  for (let i = 0; i < 3; i++) {
    const p = new Intl.DateTimeFormat('en-GB', {
      timeZone: zone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(new Date(guess));
    const v = (k: string) => p.find((x) => x.type === k)?.value;
    const actual = Date.parse(
      v('year') + '-' + v('month') + '-' + v('day') + 'T' + v('hour') + ':' + v('minute') + ':00Z',
    );
    guess += target - actual;
  }
  return new Date(guess);
}

export type CopyNode = {
  id: string;
  parentId: string | null;
  title: string;
  description: string;
  start: string;
  end: string;
  category: string;
  color: string;
  priority: string;
  completed: boolean;
  recurring: boolean;
  x: number;
  y: number;
};

export async function copyNodes(
  tx: Prisma.TransactionClient,
  nodes: CopyNode[],
  target: { dayId?: string; templateId?: string },
) {
  const ids = new Map<string, string>();
  for (const n of nodes) {
    const { id, parentId: _parentId, ...fields } = n;
    const { title, description, start, end, category, color, priority, recurring, x, y } = fields;
    const created = await tx.node.create({
      data: { title, description, start, end, category, color, priority, recurring, x, y, completed: false, ...target },
    });
    ids.set(id, created.id);
  }
  for (const n of nodes) {
    if (n.parentId && ids.has(n.parentId)) {
      await tx.node.update({ where: { id: ids.get(n.id)! }, data: { parentId: ids.get(n.parentId) } });
    }
  }
}

export async function getDay(date: string) {
  const w = await workspace();
  let day = await db.day.findUnique({
    where: { workspaceId_date: { workspaceId: w.id, date } },
    include: { nodes: true },
  });
  if (day) return day;
  try {
    return await db.$transaction(async (tx) => {
      const d = await tx.day.create({ data: { workspaceId: w.id, date } });
      const weekday = String(new Date(date + 'T12:00:00Z').getUTCDay());
      const settings = (w.settings ?? {}) as Record<string, unknown>;
      const assignments = (settings.assignments ?? {}) as Record<string, string>;
      const assignedTemplateId = assignments[weekday];

      if (assignedTemplateId) {
        const tpl = await tx.template.findFirst({
          where: { id: assignedTemplateId, workspaceId: w.id },
          include: { nodes: true },
        });
        if (tpl?.nodes.length) {
          await copyNodes(tx, tpl.nodes, { dayId: d.id });
          return tx.day.findUniqueOrThrow({ where: { id: d.id }, include: { nodes: true } });
        }
      }

      const previous = await tx.day.findFirst({
        where: { workspaceId: w.id, date: { lt: date } },
        orderBy: { date: 'desc' },
        include: { nodes: true },
      });
      const recurring = previous?.nodes.filter((n) => n.recurring) ?? [];
      if (recurring.length) await copyNodes(tx, recurring, { dayId: d.id });
      return tx.day.findUniqueOrThrow({ where: { id: d.id }, include: { nodes: true } });
    });
  } catch (e) {
    const existing = await db.day.findUnique({
      where: { workspaceId_date: { workspaceId: w.id, date } },
      include: { nodes: true },
    });
    if (existing) return existing;
    throw e;
  }
}

export async function award(tx: Prisma.TransactionClient, source: string, amount: number) {
  const wid = currentWorkspaceId();
  const existing = await tx.xp.findUnique({ where: { workspaceId_source: { workspaceId: wid, source } } });
  if (existing) return;
  await tx.xp.upsert({
    where: { workspaceId_source: { workspaceId: wid, source } },
    create: { workspaceId: wid, source, amount },
    update: {},
  });
  if (amount > 0 && !source.startsWith('consistency:')) {
    const w = await tx.workspace.findUniqueOrThrow({ where: { id: wid } });
    const daily = 'consistency:' + dateInZone(new Date(), w.timezone);
    await tx.xp.upsert({
      where: { workspaceId_source: { workspaceId: wid, source: daily } },
      create: { workspaceId: wid, source: daily, amount: 5 },
      update: {},
    });
  }
}
