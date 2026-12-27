import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth, firebaseConfigured, signInWithGoogle, signOutUser } from './firebase';
import { API_BASE } from './types';
import { LandingPage } from './LandingPage';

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

  const needsGate = !user && (serverRequiresAuth || !localBypass);

  if (needsGate) {
    return (
      <AuthContext.Provider value={value}>
        <LandingPage
          configured={firebaseConfigured}
          serverRequiresAuth={serverRequiresAuth}
          signingIn={signingIn}
          error={error}
          onSignIn={() => void signIn()}
          onContinueLocal={continueLocal}
        />
      </AuthContext.Provider>
    );
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
