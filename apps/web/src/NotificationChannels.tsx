import { useCallback, useEffect, useState } from 'react';
import { Bell, Send, Monitor, Smartphone } from 'lucide-react';
import { api } from './types';

type Status = {
  pushConfigured: boolean;
  pushEnabled: boolean;
  pushDeviceCount: number;
  telegramConfigured: boolean;
  telegramEnabled: boolean;
  windowsEnabled: boolean;
  windowsAvailable: boolean;
  worker: { lastTick: string | null; healthy: boolean };
  recent: { channel: string; status: string; attempts: number; title: string; dueAt: string }[];
};

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(new ArrayBuffer(rawData.length));
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function detectDeviceLabel(): string {
  const ua = navigator.userAgent;
  if (/android/i.test(ua)) return 'Android';
  if (/iphone|ipad/i.test(ua)) return 'iPhone / iPad';
  if (/windows/i.test(ua)) return 'Windows';
  if (/mac/i.test(ua)) return 'Mac';
  return 'Browser';
}

export function NotificationChannels() {
  const [status, setStatus] = useState<Status>();
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [thisDeviceSubscribed, setThisDeviceSubscribed] = useState(false);

  const pushSupported =
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window;

  const isIosBrowser =
    typeof navigator !== 'undefined' &&
    /iphone|ipad/i.test(navigator.userAgent) &&
    !(window.navigator as Navigator & { standalone?: boolean }).standalone;

  const checkDeviceSubscription = useCallback(async () => {
    if (!pushSupported) return;
    try {
      const reg = await navigator.serviceWorker.getRegistration('/sw.js');
      const sub = await reg?.pushManager.getSubscription();
      setThisDeviceSubscribed(Boolean(sub));
    } catch {
      setThisDeviceSubscribed(false);
    }
  }, [pushSupported]);

  const load = useCallback(async () => {
    try {
      setStatus(await api<Status>('/notifications/status'));
    } catch {
      setMessage('Could not load notification status. Restart the DAYNEX server.');
    }
  }, []);

  useEffect(() => {
    void load();
    void checkDeviceSubscription();
    const id = setInterval(() => void load(), 15000);
    return () => clearInterval(id);
  }, [load, checkDeviceSubscription]);

  async function enablePush() {
    if (!pushSupported) {
      setMessage('This browser does not support Web Push notifications.');
      return;
    }
    setBusy(true);
    setMessage('');
    try {
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') {
        throw new Error('Notification permission was blocked. Allow notifications for Daynex in your browser settings.');
      }
      const keyData = await api<{ configured: boolean; publicKey: string | null }>('/push/public-key');
      if (!keyData.configured || !keyData.publicKey) {
        throw new Error('Server Web Push keys (VAPID) are not configured yet.');
      }
      const reg = await navigator.serviceWorker.register('/sw.js');
      await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(keyData.publicKey),
      });
      const json = sub.toJSON();
      if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) {
        throw new Error('Could not read push subscription keys from browser.');
      }
      await api('/push/subscribe', 'POST', {
        endpoint: json.endpoint,
        keys: { p256dh: json.keys.p256dh, auth: json.keys.auth },
        deviceLabel: detectDeviceLabel(),
      });
      setThisDeviceSubscribed(true);
      setMessage('Push alerts enabled on this device! Tap "Send test" to see it in your notification bar.');
      await load();
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function disablePush() {
    setBusy(true);
    setMessage('');
    try {
      const reg = await navigator.serviceWorker.getRegistration('/sw.js');
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await api('/push/unsubscribe', 'POST', { endpoint: sub.endpoint }).catch(() => {});
        await sub.unsubscribe();
      }
      setThisDeviceSubscribed(false);
      setMessage('Push alerts turned off on this device.');
      await load();
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function test(channel: 'push' | 'telegram' | 'windows') {
    setBusy(true);
    setMessage('');
    try {
      await api('/notifications/test/' + channel, 'POST', {});
      setMessage(
        channel === 'push'
          ? 'Test push sent! Check your notification bar.'
          : channel === 'telegram'
            ? 'Telegram test sent.'
            : 'Windows test requested successfully.',
      );
      await load();
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="surface notification-channels">
      <div className="card-heading">
        <Bell size={19} />
        <h2>Notification channels</h2>
      </div>
      {!status ? (
        <p className="muted">Loading channel status…</p>
      ) : (
        <>
          <p className="muted">
            Worker{' '}
            {status.worker.healthy && status.worker.lastTick
              ? 'last ran at ' + new Date(status.worker.lastTick).toLocaleTimeString()
              : 'has not completed a successful check yet'}
            .
          </p>

          <div className="channel-row" style={{ flexWrap: 'wrap' }}>
            <Smartphone size={18} />
            <div>
              <strong>Mobile &amp; browser push</strong>
              <small>
                {!pushSupported
                  ? isIosBrowser
                    ? 'On iPhone/iPad: tap Share → Add to Home Screen first, then open Daynex from your Home Screen to enable alerts.'
                    : 'Not supported in this browser.'
                  : !status.pushConfigured
                    ? 'Add VAPID_PUBLIC_KEY & VAPID_PRIVATE_KEY to server env vars and restart.'
                    : !status.pushEnabled
                      ? 'Disabled in settings above.'
                      : thisDeviceSubscribed
                        ? `Enabled on this device (${status.pushDeviceCount} ${status.pushDeviceCount === 1 ? 'device' : 'devices'} total) · Free Web Push`
                        : status.pushDeviceCount > 0
                          ? `Active on ${status.pushDeviceCount} other ${status.pushDeviceCount === 1 ? 'device' : 'devices'}. Enable here too.`
                          : 'Tap Enable to receive schedule name & time right in your notification bar.'}
              </small>
            </div>
            <div className="toolbar">
              {pushSupported && status.pushConfigured && (
                thisDeviceSubscribed ? (
                  <>
                    <button disabled={busy} onClick={() => void disablePush()}>
                      Disable
                    </button>
                    <button
                      className="primary"
                      disabled={busy || !status.pushEnabled}
                      onClick={() => void test('push')}
                    >
                      Send test
                    </button>
                  </>
                ) : (
                  <button
                    className="primary"
                    disabled={busy || !status.pushEnabled}
                    onClick={() => void enablePush()}
                  >
                    Enable on this device
                  </button>
                )
              )}
            </div>
          </div>

          <div className="channel-row">
            <Send size={18} />
            <div>
              <strong>Telegram</strong>
              <small>
                {!status.telegramEnabled
                  ? 'Disabled in settings'
                  : status.telegramConfigured
                    ? 'Configured in running server'
                    : 'Missing in running server. Check apps/server/.env and restart.'}
              </small>
            </div>
            <button
              disabled={busy || !status.telegramConfigured || !status.telegramEnabled}
              onClick={() => void test('telegram')}
            >
              Send test
            </button>
          </div>

          <div className="channel-row">
            <Monitor size={18} />
            <div>
              <strong>Windows</strong>
              <small>
                {!status.windowsEnabled
                  ? 'Disabled in settings'
                  : status.windowsAvailable
                    ? 'Automatic on this Windows server'
                    : 'Available when the server runs on Windows'}
              </small>
            </div>
            <button
              disabled={busy || !status.windowsEnabled || !status.windowsAvailable}
              onClick={() => void test('windows')}
            >
              Show test
            </button>
          </div>

          {message && (
            <p className="channel-message" role="status">
              {message}
            </p>
          )}

          {!!status.recent.length && (
            <div className="channel-history">
              <strong>Recent deliveries</strong>
              {status.recent.slice(0, 6).map((d, i) => (
                <div key={i}>
                  <span>
                    {d.title} · {d.channel}
                  </span>
                  <small>
                    {d.status}
                    {d.attempts ? ' · ' + d.attempts + ' retries' : ''}
                  </small>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}
