import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from './auth.jsx';
import { create, list } from './api.js';

const DataCtx = createContext(null);

export function DataProvider({ children }) {
  const { user } = useAuth();
  const [bots, setBots] = useState([]);
  const [events, setEvents] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [settings, setSettings] = useState({});
  const [loading, setLoading] = useState(true);
  const alive = useRef(true);

  const refreshBots = useCallback(async () => {
    if (!user) return;
    try {
      const res = await list('bots', { sort: '-created', perPage: 60, filter: `owner="${user.id}"` });
      if (alive.current) setBots(res.items || []);
    } catch {
      /* keep last known good */
    }
  }, [user]);

  const refreshEvents = useCallback(async () => {
    if (!user) return;
    try {
      const res = await list('events', { sort: '-created', perPage: 24, filter: `owner="${user.id}"` });
      if (alive.current) setEvents(res.items || []);
    } catch {
      /* silent */
    }
  }, [user]);

  const refreshAnnouncements = useCallback(async () => {
    try {
      const res = await list('announcements', { sort: '-created', perPage: 5, filter: 'active=true' });
      if (alive.current) setAnnouncements(res.items || []);
    } catch {
      /* silent */
    }
  }, []);

  const refreshSettings = useCallback(async () => {
    try {
      const res = await list('settings', { perPage: 50, fields: 'id,key,value' });
      const map = {};
      (res.items || []).forEach((r) => {
        map[r.key] = r.value;
      });
      if (alive.current) setSettings(map);
    } catch {
      /* silent */
    }
  }, []);

  const refreshAll = useCallback(async () => {
    setLoading(true);
    await Promise.all([refreshBots(), refreshEvents(), refreshAnnouncements(), refreshSettings()]);
    if (alive.current) setLoading(false);
  }, [refreshBots, refreshEvents, refreshAnnouncements, refreshSettings]);

  useEffect(() => {
    alive.current = true;
    if (!user) {
      setBots([]);
      setEvents([]);
      setLoading(false);
      return undefined;
    }
    refreshAll();
    const t1 = setInterval(refreshBots, 15000);
    const t2 = setInterval(refreshEvents, 30000);
    const t3 = setInterval(refreshAnnouncements, 120000);
    return () => {
      alive.current = false;
      clearInterval(t1);
      clearInterval(t2);
      clearInterval(t3);
    };
  }, [user, refreshAll, refreshBots, refreshEvents, refreshAnnouncements]);

  const logEvent = useCallback(
    async (kind, message, botId) => {
      if (!user) return;
      try {
        await create('events', {
          owner: user.id,
          kind,
          message: String(message).slice(0, 300),
          bot: botId || '',
        });
        refreshEvents();
      } catch {
        /* non-blocking audit trail */
      }
    },
    [user, refreshEvents],
  );

  const stats = useMemo(() => {
    const running = bots.filter((b) => b.status === 'running');
    const crashed = bots.filter((b) => b.status === 'crashed');
    const cpu = running.reduce((a, b) => a + (Number(b.cpu) || 0), 0);
    const ram = running.reduce((a, b) => a + (Number(b.ram) || 0), 0);
    return { total: bots.length, running: running.length, crashed: crashed.length, cpu, ram };
  }, [bots]);

  const value = useMemo(
    () => ({
      bots,
      events,
      announcements,
      settings,
      loading,
      stats,
      refreshAll,
      refreshBots,
      refreshEvents,
      refreshAnnouncements,
      refreshSettings,
      logEvent,
    }),
    [bots, events, announcements, settings, loading, stats, refreshAll, refreshBots, refreshEvents, refreshAnnouncements, refreshSettings, logEvent],
  );

  return <DataCtx.Provider value={value}>{children}</DataCtx.Provider>;
}

export function useData() {
  const ctx = useContext(DataCtx);
  if (!ctx) throw new Error('useData must be used inside DataProvider');
  return ctx;
}
