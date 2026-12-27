import { getFreshIdToken } from './firebase';

export type { Node, Day, Task, Session, Template, Reward, Workspace, Boot } from '@daynex/shared';

export const API_BASE = (import.meta.env.VITE_API_URL?.trim().replace(/\/+$/, '') ?? '') + '/api';

export async function api<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const token = await getFreshIdToken();
  const headers: Record<string, string> = {};
  if (body) headers['Content-Type'] = 'application/json';
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const r = await fetch(API_BASE + path, {
    method,
    headers: Object.keys(headers).length ? headers : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await r.json();
  if (!r.ok) throw new Error(data.error ?? 'Request failed');
  return data as T;
}

export function shift(date: string, n: number) {
  const d = new Date(date + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function dateLabel(
  date: string,
  opts: Intl.DateTimeFormatOptions = { weekday: 'long', month: 'long', day: 'numeric' },
) {
  return new Intl.DateTimeFormat('en-US', { ...opts, timeZone: 'UTC' }).format(
    new Date(date + 'T12:00:00Z'),
  );
}

export function zoneDate(date: Date, zone: string) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: zone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const v = (k: string) => parts.find((p) => p.type === k)?.value;
  return v('year') + '-' + v('month') + '-' + v('day');
}

export function clockTime(s: string) {
  const [h, m] = s.split(':').map(Number);
  return (h % 12 || 12) + ':' + String(m).padStart(2, '0') + ' ' + (h >= 12 ? 'PM' : 'AM');
}
