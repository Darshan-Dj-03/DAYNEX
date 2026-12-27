import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  setPersistence,
  browserLocalPersistence,
  type Auth,
  type User,
} from 'firebase/auth';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY?.trim(),
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN?.trim(),
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID?.trim(),
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET?.trim(),
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID?.trim(),
  appId: import.meta.env.VITE_FIREBASE_APP_ID?.trim(),
};

export const firebaseConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.authDomain && firebaseConfig.projectId && firebaseConfig.appId,
);

let app: FirebaseApp | null = null;
let authInstance: Auth | null = null;

if (firebaseConfigured) {
  app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
  authInstance = getAuth(app);
  void setPersistence(authInstance, browserLocalPersistence).catch(() => {});
}

export const auth = authInstance;

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export async function signInWithGoogle(): Promise<User | null> {
  if (!authInstance) {
    throw new Error('Firebase is not configured yet. Add VITE_FIREBASE_* keys to apps/web/.env.');
  }
  try {
    const result = await signInWithPopup(authInstance, googleProvider);
    return result.user;
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code ?? '';
    if (code === 'auth/popup-blocked') {
      await signInWithRedirect(authInstance, googleProvider);
      return null;
    }
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      throw new Error('Sign-in was cancelled. Try again when ready.');
    }
    if (code === 'auth/unauthorized-domain') {
      throw new Error(
        'This domain is not authorized in Firebase. Add localhost and 127.0.0.1 in Firebase Console → Authentication → Settings → Authorized domains.',
      );
    }
    if (code === 'auth/operation-not-allowed') {
      throw new Error(
        'Google sign-in is disabled in Firebase. Enable it under Firebase Console → Authentication → Sign-in method → Google.',
      );
    }
    throw err instanceof Error ? err : new Error('Could not sign in with Google.');
  }
}

export async function signOutUser(): Promise<void> {
  if (!authInstance) return;
  await signOut(authInstance);
}

export async function getFreshIdToken(forceRefresh = false): Promise<string | null> {
  if (!authInstance?.currentUser) return null;
  try {
    return await authInstance.currentUser.getIdToken(forceRefresh);
  } catch {
    return null;
  }
}
