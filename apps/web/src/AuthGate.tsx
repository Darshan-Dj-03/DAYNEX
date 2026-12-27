import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { AlertCircle, ArrowRight, CheckCircle2, ShieldCheck } from 'lucide-react';
import { auth, firebaseConfigured, signInWithGoogle, signOutUser } from './firebase';
import { API_BASE } from './types';

type AuthContextValue = {
  user: User | null;
  loading: boolean;
  configured: boolean;
  localBypass: boolean;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
  error: string;
  clearError: () => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(firebaseConfigured);
  const [signingIn, setSigningIn] = useState(false);
  const [error, setError] = useState('');
  const [serverRequiresAuth, setServerRequiresAuth] = useState(false);
  const [localBypass, setLocalBypass] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem('daynex-local-mode') === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    let active = true;
    fetch(API_BASE + '/auth/config')
      .then((r) => (r.ok ? r.json() : null))
      .then((cfg: { firebaseAuthRequired?: boolean } | null) => {
        if (active && cfg) setServerRequiresAuth(Boolean(cfg.firebaseAuthRequired));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!auth) {
      setLoading(false);
      return;
    }
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      if (u) {
        setLocalBypass(false);
        try {
          sessionStorage.removeItem('daynex-local-mode');
        } catch {}
      }
      setLoading(false);
    });
    return () => unsub();
  }, []);

  const signIn = useCallback(async () => {
    setError('');
    setSigningIn(true);
    try {
      await signInWithGoogle();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Sign-in failed. Please try again.');
    } finally {
      setSigningIn(false);
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    setError('');
    await signOutUser();
    setLocalBypass(false);
    try {
      sessionStorage.removeItem('daynex-local-mode');
    } catch {}
  }, []);

  const continueLocal = useCallback(() => {
    setLocalBypass(true);
    try {
      sessionStorage.setItem('daynex-local-mode', '1');
    } catch {}
  }, []);

  const value: AuthContextValue = {
    user,
    loading,
    configured: firebaseConfigured,
    localBypass,
    signIn,
    signOut: handleSignOut,
    error,
    clearError: () => setError(''),
  };

  if (loading) {
    return (
      <AuthContext.Provider value={value}>
        <div className="auth-screen theme-daylight">
          <div className="auth-loading">Opening Daynex…</div>
        </div>
      </AuthContext.Provider>
    );
  }

  // Show the calm Google Sign-In screen whenever user isn't signed in (unless they chose local mode while unconfigured).
  const needsGate = !user && (serverRequiresAuth || !localBypass);

  if (needsGate) {
    return (
      <AuthContext.Provider value={value}>
        <div className="auth-screen theme-daylight">
          <motion.div
            className="auth-card"
            initial={{ opacity: 0, y: 18, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.48, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="auth-brand">
              <div className="brand-mark" aria-hidden="true">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <circle cx="12" cy="12" r="4" />
                  <path d="M12 2.5v2.2M12 19.3v2.2M4.8 4.8l1.6 1.6M17.6 17.6l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.8 19.2l1.6-1.6M17.6 6.4l1.6-1.6" />
                </svg>
              </div>
              <div className="brand-wordmark">
                <strong>Daynex</strong>
                <span>Calm daily rhythm</span>
              </div>
            </div>

            <h1>Plan your day with quiet clarity.</h1>
            <p className="auth-lead">
              Sign in with Google to keep your schedule, day map, focus sessions, and tasks synced to your personal workspace.
            </p>

            <AnimatePresence>
              {error && (
                <motion.div
                  className="auth-error"
                  role="alert"
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                >
                  <AlertCircle size={16} />
                  <span>{error}</span>
                </motion.div>
              )}
            </AnimatePresence>

            {firebaseConfigured ? (
              <motion.button
                whileTap={{ scale: 0.985 }}
                className="google-btn"
                onClick={() => void signIn()}
                disabled={signingIn}
              >
                <GoogleMark />
                <span>{signingIn ? 'Connecting to Google…' : 'Continue with Google'}</span>
              </motion.button>
            ) : (
              <div className="auth-setup-box">
                <div className="auth-setup-title">
                  <ShieldCheck size={16} />
                  <strong>Connect your Firebase project</strong>
                </div>
                <p>
                  Add your web app config to <code>apps/web/.env</code> and restart Vite to enable Google Sign-In:
                </p>
                <pre>{`VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_AUTH_DOMAIN=...
VITE_FIREBASE_PROJECT_ID=...
VITE_FIREBASE_APP_ID=...`}</pre>
                {!serverRequiresAuth && (
                  <button className="auth-local-btn" onClick={continueLocal}>
                    Continue in local workspace <ArrowRight size={14} />
                  </button>
                )}
              </div>
            )}

            <div className="auth-features">
              <span>
                <CheckCircle2 size={14} /> Secured by Firebase Auth
              </span>
              <span>
                <CheckCircle2 size={14} /> Private personal workspace
              </span>
            </div>
          </motion.div>
        </div>
      </AuthContext.Provider>
    );
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
