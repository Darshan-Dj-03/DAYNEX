import { setVapidDetails, sendNotification } from 'web-push';
import { db } from './core.js';

export type StoredPushSubscription = {
  endpoint: string;
  keys: { p256dh: string; auth: string };
  deviceLabel?: string;
  createdAt?: string;
};

export type PushPayload = {
  title: string;
  body: string;
  url?: string;
  tag?: string;
};

export function vapidPublicKey(): string {
  return (process.env.VAPID_PUBLIC_KEY ?? '').trim();
}

function vapidPrivateKey(): string {
  return (process.env.VAPID_PRIVATE_KEY ?? '').trim();
}

function vapidSubject(): string {
  return (process.env.VAPID_SUBJECT ?? 'mailto:alerts@daynex.app').trim();
}

export function pushConfigured(): boolean {
  return Boolean(vapidPublicKey() && vapidPrivateKey());
}

let configuredSignature = '';
function ensureConfigured() {
  if (!pushConfigured()) {
    throw new Error(
      'Web Push is not configured on the server. Add VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY to environment variables and restart.',
    );
  }
  const sig = `${vapidSubject()}|${vapidPublicKey()}|${vapidPrivateKey()}`;
  if (configuredSignature !== sig) {
    setVapidDetails(vapidSubject(), vapidPublicKey(), vapidPrivateKey());
    configuredSignature = sig;
  }
}

export function readSubscriptions(settings: Record<string, unknown>): StoredPushSubscription[] {
  const raw = settings.pushSubscriptions;
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (s): s is StoredPushSubscription =>
      Boolean(
        s &&
          typeof s === 'object' &&
          typeof (s as StoredPushSubscription).endpoint === 'string' &&
          (s as StoredPushSubscription).keys &&
          typeof (s as StoredPushSubscription).keys.p256dh === 'string' &&
          typeof (s as StoredPushSubscription).keys.auth === 'string',
      ),
  );
}

export async function sendWebPushToWorkspace(
  workspaceId: string,
  payload: PushPayload,
): Promise<{ sent: number; failed: number; removed: number }> {
  ensureConfigured();
  const w = await db.workspace.findUnique({ where: { id: workspaceId } });
  if (!w) return { sent: 0, failed: 0, removed: 0 };

  const settings = (w.settings ?? {}) as Record<string, unknown>;
  const subs = readSubscriptions(settings);
  if (!subs.length) return { sent: 0, failed: 0, removed: 0 };

  const message = JSON.stringify({
    title: payload.title,
    body: payload.body,
    url: payload.url ?? '/',
    tag: payload.tag ?? 'daynex-reminder',
  });

  const staleEndpoints = new Set<string>();
  let sent = 0;
  let failed = 0;

  await Promise.all(
    subs.map(async (sub) => {
      try {
        await sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth },
          },
          message,
          { TTL: 3600 },
        );
        sent++;
      } catch (err: unknown) {
        const statusCode = (err as { statusCode?: number })?.statusCode;
        if (statusCode === 404 || statusCode === 410) {
          staleEndpoints.add(sub.endpoint);
        } else {
          failed++;
        }
      }
    }),
  );

  if (staleEndpoints.size > 0) {
    const kept = subs.filter((s) => !staleEndpoints.has(s.endpoint));
    await db.workspace.update({
      where: { id: w.id },
      data: { settings: { ...settings, pushSubscriptions: kept } },
    });
  }

  return { sent, failed, removed: staleEndpoints.size };
}
