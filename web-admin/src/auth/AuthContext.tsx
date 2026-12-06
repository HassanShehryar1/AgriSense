import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import {
  clearToken,
  fetchMe,
  getToken,
  login as apiLogin,
  logout as apiLogout,
  SESSION_EXPIRED_EVENT,
  type CurrentUser,
} from "../api";

import { NotAllowedOnWeb, WEB_ROLES } from "./errors";

// AU-01 / AU-04: login state of the web admin.

interface AuthState {
  user: CurrentUser | null;
  checking: boolean;
  sessionExpired: boolean;
  login: (identity: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [checking, setChecking] = useState(() => Boolean(getToken()));
  const [sessionExpired, setSessionExpired] = useState(false);

  // On page load, check a saved token with the server.
  useEffect(() => {
    if (!getToken()) return;
    fetchMe()
      .then(setUser)
      .catch(() => clearToken())
      .finally(() => setChecking(false));
  }, []);

  // Any API call that gets HTTP 401 sends the user back to the login page.
  useEffect(() => {
    const onExpired = () => {
      setUser(null);
      setSessionExpired(true);
    };
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired);
  }, []);

  const login = useCallback(async (identity: string, password: string) => {
    const me = await apiLogin(identity, password);
    if (!(WEB_ROLES as readonly string[]).includes(me.role)) {
      await apiLogout();
      throw new NotAllowedOnWeb();
    }
    setSessionExpired(false);
    setUser(me);
  }, []);

  const logout = useCallback(async () => {
    await apiLogout().catch(() => undefined);
    setSessionExpired(false);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, checking, sessionExpired, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
