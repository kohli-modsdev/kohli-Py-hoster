import { useEffect, useRef, useState } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { CommandPalette, MobileNav, PageTransition, Sidebar, Topbar } from './components/Layout.jsx';
import { Toaster, toast } from './components/ui.jsx';
import { create, list } from './lib/api.js';
import { useAuth } from './lib/auth.jsx';
import { useData } from './lib/data.jsx';
import { BOT_LIMIT } from './lib/plans.js';
import Admin from './pages/Admin.jsx';
import Analytics from './pages/Analytics.jsx';
import Billing from './pages/Billing.jsx';
import BotDetail from './pages/BotDetail.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Deploy from './pages/Deploy.jsx';
import Fleet from './pages/Fleet.jsx';
import Licenses from './pages/Licenses.jsx';
import Login from './pages/Login.jsx';
import Settings from './pages/Settings.jsx';
import Support from './pages/Support.jsx';

const TITLES = [
  [/^\/$/, 'Overview', 'control plane'],
  [/^\/fleet\/.+/, 'Bot console', 'fleet · runtime'],
  [/^\/fleet/, 'Fleet', 'control plane'],
  [/^\/deploy/, 'Deploy', 'pipeline'],
  [/^\/analytics/, 'Analytics', 'insights'],
  [/^\/licenses/, 'Licences', 'growth'],
  [/^\/billing/, 'Billing', 'growth'],
  [/^\/support/, 'Support', 'help desk'],
  [/^\/settings/, 'Settings', 'account'],
  [/^\/admin/, 'Admin', 'owner tools'],
];

function readLogoutReason() {
  const r = sessionStorage.getItem('nx.logout_reason');
  if (r) sessionStorage.removeItem('nx.logout_reason');
  return r;
}

export default function App() {
  const { user, booting } = useAuth();
  const { bots, announcements } = useData();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const loc = useLocation();
  const synced = useRef(false);

  useEffect(() => {
    const reason = readLogoutReason();
    if (reason && !user) toast(reason, 'info', 5200);
  }, [user]);

  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  /* register the member row so the owner can see accounts in the admin suite */
  useEffect(() => {
    if (!user || synced.current) return;
    synced.current = true;
    (async () => {
      try {
        const res = await list('members', { perPage: 1, filter: `user="${user.id}"` });
        if (!res.items?.length) {
          await create('members', {
            user: user.id,
            email: user.email,
            name: user.name || user.email.split('@')[0],
            plan: 'free',
            blocked: false,
          });
        }
      } catch {
        /* non-critical */
      }
    })();
  }, [user]);

  if (booting) {
    return (
      <>
        <div className="aurora"><i /><i /><i /></div>
        <div className="grain" />
        <div className="center" style={{ minHeight: '100dvh', position: 'relative', zIndex: 3 }}>
          <div className="col center" style={{ gap: 14 }}>
            <div className="brand-mark" style={{ width: 54, height: 54, borderRadius: 17 }}>
              <span style={{ fontFamily: 'var(--display)', fontWeight: 700, fontSize: 20 }}>N</span>
            </div>
            <div className="tiny muted" style={{ letterSpacing: '.22em', textTransform: 'uppercase' }}>booting panel</div>
          </div>
        </div>
      </>
    );
  }

  if (!user) {
    return (
      <>
        <div className="aurora"><i /><i /><i /></div>
        <div className="gridlines" />
        <div className="grain" />
        <Login />
        <Toaster />
      </>
    );
  }

  const match = TITLES.find(([re]) => re.test(loc.pathname)) || TITLES[0];
  const plan = { name: 'Starter', botsUsed: bots.length, botsTotal: BOT_LIMIT };

  return (
    <>
      <div className="aurora"><i /><i /><i /></div>
      <div className="gridlines" />
      <div className="grain" />
      <div className="app">
        <Sidebar running={bots.filter((b) => b.status === 'running').length} plan={plan} />
        <div className="main">
          <Topbar title={match[1]} crumb={`nexus · ${match[2]}`} onOpenPalette={() => setPaletteOpen(true)} notices={announcements} />
          <PageTransition>
            <div style={{ maxWidth: 1440, margin: '0 auto' }}>
              <Routes>
                <Route path="/" element={<Dashboard />} />
                <Route path="/fleet" element={<Fleet />} />
                <Route path="/fleet/:id" element={<BotDetail />} />
                <Route path="/deploy" element={<Deploy />} />
                <Route path="/analytics" element={<Analytics />} />
                <Route path="/licenses" element={<Licenses />} />
                <Route path="/billing" element={<Billing />} />
                <Route path="/support" element={<Support />} />
                <Route path="/settings" element={<Settings />} />
                <Route path="/admin" element={<Admin />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </div>
          </PageTransition>
        </div>
      </div>
      <MobileNav />
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
      <Toaster />
    </>
  );
}
