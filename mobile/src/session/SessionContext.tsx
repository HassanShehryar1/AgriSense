import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import type { ReactNode } from 'react';
import { AppState } from 'react-native';
import { login as apiLogin, logout as apiLogout } from '../services/authService';
import {
  clearSession,
  loadSession,
  saveSession,
} from '../services/sessionStorage';
import { offline } from '../storage/offline';
import { syncQueue } from '../storage/sync';
import type { Session } from '../types/auth';

type SessionContextValue = {
  session: Session | null;
  loading: boolean;
  expired: boolean;
  signIn: (identifier: string, password: string) => Promise<Session>;
  signOut: () => Promise<void>;
};

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [expired, setExpired] = useState(false);

  // Restore a saved session when the app starts
  useEffect(() => {
    loadSession().then((saved) => {
      offline.setUser(saved?.user.id ?? null);
      setSession(saved);
      setLoading(false);
    });
  }, []);

  // End the session automatically when it expires
  useEffect(() => {
    if (!session) return;
    const msLeft = new Date(session.expiresAt).getTime() - Date.now();
    const timer = setTimeout(() => {
      clearSession();
      offline.setUser(null); // saved data stays for the next login of this user
      setSession(null);
      setExpired(true);
    }, Math.max(msLeft, 0));
    return () => clearTimeout(timer);
  }, [session]);

  // Send records made offline while the user is logged in (AG-39)
  useEffect(() => {
    if (!session?.user.farmId) return;
    syncQueue.start({ id: session.user.id, farmId: session.user.farmId, token: session.token });
    const appState = AppState.addEventListener('change', (next) => {
      if (next === 'active') syncQueue.wake();
    });
    const stopListening = offline.subscribe(() => {
      if (offline.getOfflineSince() === null) syncQueue.wake(); // the server answers again
    });
    return () => {
      appState.remove();
      stopListening();
      syncQueue.stop();
    };
  }, [session]);

  const signIn = useCallback(async (identifier: string, password: string) => {
    const next = await apiLogin(identifier, password);
    await saveSession(next);
    setExpired(false);
    offline.setUser(next.user.id);
    setSession(next);
    return next;
  }, []);

  const signOut = useCallback(async () => {
    const token = session?.token;
    try {
      if (token) await apiLogout(token);
    } finally {
      await clearSession();
      await offline.clearUserCache(); // records that are not synced yet are kept
      offline.setUser(null);
      setExpired(false);
      setSession(null);
    }
  }, [session]);

  const value = useMemo(
    () => ({ session, loading, expired, signIn, signOut }),
    [session, loading, expired, signIn, signOut]
  );

  return (
    <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
  );
}

export function useSession() {
  const ctx = useContext(SessionContext);
  if (!ctx) {
    throw new Error('useSession must be used inside SessionProvider');
  }
  return ctx;
}