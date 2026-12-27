import { AsyncLocalStorage } from 'node:async_hooks';
import { createVerify } from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';

export type VerifiedUser = {
  uid: string;
  email: string | null;
  name: string | null;
  picture: string | null;
  workspaceId: string;
};

type AuthStore = {
  workspaceId: string;
  user: VerifiedUser | null;
};

const storage = new AsyncLocalStorage<AuthStore>();

export function currentWorkspaceId(): string {
  return storage.getStore()?.workspaceId ?? 'local';
}

export function currentUser(): VerifiedUser | null {
  return storage.getStore()?.user ?? null;
}

export function runWithWorkspace<T>(workspaceId: string, fn: () => Promise<T>): Promise<T> {
  return storage.run({ workspaceId, user: null }, fn);
}

export function firebaseProjectId(): string {
  return (process.env.FIREBASE_PROJECT_ID ?? process.env.VITE_FIREBASE_PROJECT_ID ?? '').trim();
}

export function firebaseAuthEnabled(): boolean {
  return firebaseProjectId().length > 0;
}

const CERTS_URL = 'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';
let certCache: { certs: Record<string, string>; expiresAt: number } | null = null;

async function getGoogleCerts(forceRefresh = false): Promise<Record<string, string>> {
  if (!forceRefresh && certCache && Date.now() < certCache.expiresAt) {
    return certCache.certs;
  }
  const res = await fetch(CERTS_URL);
  if (!res.ok) {
    throw new Error('Failed to fetch Google Firebase public keys');
  }
  const certs = (await res.json()) as Record<string, string>;
  const cacheControl = res.headers.get('cache-control') ?? '';
  const match = cacheControl.match(/max-age=(\d+)/i);
  const maxAgeMs = match ? Number(match[1]) * 1000 : 3600_000;
  certCache = { certs, expiresAt: Date.now() + Math.max(60_000, maxAgeMs) };
  return certs;
}

function base64UrlDecode(input: string): Buffer {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + '='.repeat(padLen), 'base64');
}

export async function verifyFirebaseIdToken(token: string, projectId: string): Promise<VerifiedUser> {
  const parts = token.split('.');
  if (parts.length !== 3) throw new Error('Malformed ID token');
  const [rawHeader, rawPayload, rawSig] = parts;

  let header: { alg?: string; kid?: string };
  let payload: Record<string, unknown>;
  try {
    header = JSON.parse(base64UrlDecode(rawHeader).toString('utf8'));
    payload = JSON.parse(base64UrlDecode(rawPayload).toString('utf8'));
  } catch {
    throw new Error('Invalid ID token encoding');
  }

  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Unsupported ID token algorithm');
  }

  let certs = await getGoogleCerts(false);
  let cert = certs[header.kid];
  if (!cert) {
    certs = await getGoogleCerts(true);
    cert = certs[header.kid];
  }
  if (!cert) {
    throw new Error('Unknown signing key');
  }

  const verifier = createVerify('RSA-SHA256');
  verifier.update(`${rawHeader}.${rawPayload}`);
  verifier.end();
  const valid = verifier.verify(cert, base64UrlDecode(rawSig));
  if (!valid) {
    throw new Error('Invalid ID token signature');
  }

  const now = Math.floor(Date.now() / 1000);
  const iss = `https://securetoken.google.com/${projectId}`;
  const sub = typeof payload.sub === 'string' ? payload.sub : '';
  const aud = payload.aud;
  const exp = Number(payload.exp);
  const iat = Number(payload.iat);

  if (payload.iss !== iss) throw new Error('Invalid token issuer');
  if (aud !== projectId) throw new Error('Invalid token audience');
  if (!sub || sub.length > 128) throw new Error('Invalid token subject');
  if (!Number.isFinite(exp) || exp <= now) throw new Error('ID token has expired');
  if (!Number.isFinite(iat) || iat > now + 300) throw new Error('Invalid token issued-at time');

  return {
    uid: sub,
    email: typeof payload.email === 'string' ? payload.email : null,
    name: typeof payload.name === 'string' ? payload.name : null,
    picture: typeof payload.picture === 'string' ? payload.picture : null,
    workspaceId: `fb:${sub}`,
  };
}

export function authMiddleware(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization ?? '';
  const match = header.match(/^Bearer\s+(.+)$/i);
  const projectId = firebaseProjectId();

  // If a bearer token is supplied and projectId is configured, verify it strictly.
  if (match && projectId) {
    verifyFirebaseIdToken(match[1].trim(), projectId)
      .then((user) => {
        storage.run({ workspaceId: user.workspaceId, user }, () => next());
      })
      .catch((err) => {
        res.status(401).json({ error: err instanceof Error ? err.message : 'Unauthorized' });
      });
    return;
  }

  // If Firebase verification is enabled on the server, require authentication on /api routes.
  if (projectId) {
    res.status(401).json({ error: 'Authentication required. Please sign in with Google.' });
    return;
  }

  // Local workspace fallback when FIREBASE_PROJECT_ID is not configured on the server.
  storage.run({ workspaceId: 'local', user: null }, () => next());
}
