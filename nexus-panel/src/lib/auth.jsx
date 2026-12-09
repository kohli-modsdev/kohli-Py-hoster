import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  ADMIN_EMAIL,
  getToken,
  refreshAuth,
  setToken,
  setUnauthorizedHandler,
  signIn,
  signOut,
  signUp,
} from './api.js';

const AuthCtx = createContext(null);

const IDLE_LIMIT = 45 * 60 * 1000; // panel auto-locks after 45 min of no activity
const LAST_SEEN_KEY = 'nx.lastseen';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [booting, setBooting] = useState(true);
  const [locked, setLocked] = useState(false);
  const timer = useRef(null);

  const hardLogout = useCallback((reason) => {
    signOut();
    setUser(null);
    setLocked(false);
    if (reason) sessionStorage.setItem('nx.logout_reason', reason);
  }, []);

  const boot = useCallback(async () => {
    if (!getToken()) {
      setBooting(false);
      return;
    }
    try {
      const res = await refreshAuth();
      if (res && res.record) {
        setUser(res.record);
        localStorage.setItem(LAST_SEEN_KEY, String(Date.now()));
      }
    } catch {
      setToken('');
    } finally {
      setBooting(false);
    }
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => hardLogout('Your session expired. Sign in again.'));
    boot();
  }, [boot, hardLogout]);

  /* idle lock */
  useEffect(() => {
    if (!user) return undefined;
    const bump = () => localStorage.setItem(LAST_SEEN_KEY, String(Date.now()));
    const check = () => {
      const last = Number(localStorage.getItem(LAST_SEEN_KEY) || 0);
      if (last && Date.now() - last > IDLE_LIMIT) {
        hardLogout('Panel locked after 45 minutes of inactivity.');
      }
    };
    const events = ['click', 'keydown', 'pointermove', 'scroll'];
    events.forEach((e) => window.addEventListener(e, bump, { passive: true }));
    timer.current = setInterval(check, 60 * 1000);
    return () => {
      events.forEach((e) => window.removeEventListener(e, bump));
      clearInterval(timer.current);
    };
  }, [user, hardLogout]);

  /* silent token refresh */
  useEffect(() => {
    if (!user) return undefined;
    const id = setInterval(() => {
      refreshAuth()
        .then((res) => res && res.record && setUser(res.record))
        .catch(() => {});
    }, 50 * 60 * 1000);
    return () => clearInterval(id);
  }, [user]);

  const login = useCallback(async (email, password) => {
    const lockUntil = Number(sessionStorage.getItem('nx.lock_until') || 0);
    if (Date.now() < lockUntil) throw new Error(`Too many attempts. Try again in ${Math.ceil((lockUntil - Date.now()) / 1000)}s.`);
    let data;
    try {
      data = await signIn({ email: email.trim().toLowerCase(), password });
    } catch (e) {
      const n = Number(sessionStorage.getItem('nx.fails') || 0) + 1;
      sessionStorage.setItem('nx.fails', String(n));
      if (n >= 5) sessionStorage.setItem('nx.lock_until', String(Date.now() + Math.min(300, 15 * 2 ** (n - 5)) * 1000));
      throw e;
    }
    sessionStorage.removeItem('nx.fails');
    setUser(data.record);
    localStorage.setItem(LAST_SEEN_KEY, String(Date.now()));
    sessionStorage.removeItem('nx.logout_reason');
    return data.record;
  }, []);

  const register = useCallback(async ({ email, password, name }) => {
    const { auth } = await signUp({ email: email.trim().toLowerCase(), password, name });
    setUser(auth.record);
    localStorage.setItem(LAST_SEEN_KEY, String(Date.now()));
    return auth.record;
  }, []);

  const logout = useCallback(() => hardLogout(null), [hardLogout]);

  const value = useMemo(
    () => ({
      user,
      booting,
      locked,
      isAdmin: !!user && String(user.email || '').toLowerCase() === ADMIN_EMAIL,
      login,
      register,
      logout,
    }),
    [user, booting, locked, login, register, logout],
  );

  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthCtx);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
