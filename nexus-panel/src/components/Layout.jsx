import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  BadgeIndianRupee,
  Bell,
  Boxes,
  Command,
  Cpu,
  CreditCard,
  Crown,
  Gauge,
  Headphones,
  KeyRound,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Menu,
  Rocket,
  Search,
  Settings as SettingsIcon,
  ShieldCheck,
  Sparkles,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/auth.jsx';
import { cx } from '../lib/utils.js';
import { Avatar, Badge, IconButton } from './ui.jsx';

export const NAV_GROUPS = [
  {
    label: 'Control',
    items: [
      { to: '/', icon: LayoutDashboard, label: 'Overview', end: true },
      { to: '/fleet', icon: Boxes, label: 'Fleet' },
      { to: '/deploy', icon: Rocket, label: 'Deploy' },
      { to: '/analytics', icon: Activity, label: 'Analytics' },
    ],
  },
  {
    label: 'Growth',
    items: [
      { to: '/licenses', icon: KeyRound, label: 'Licences' },
      { to: '/billing', icon: CreditCard, label: 'Billing' },
    ],
  },
  {
    label: 'System',
    items: [
      { to: '/support', icon: LifeBuoy, label: 'Support' },
      { to: '/settings', icon: SettingsIcon, label: 'Settings' },
      { to: '/admin', icon: ShieldCheck, label: 'Admin', admin: true },
    ],
  },
];

const MOBILE_ITEMS = [
  { to: '/', icon: Gauge, label: 'Home', end: true },
  { to: '/fleet', icon: Boxes, label: 'Fleet' },
  { to: '/deploy', icon: Rocket, label: 'Deploy' },
  { to: '/billing', icon: CreditCard, label: 'Plan' },
  { to: '/settings', icon: SettingsIcon, label: 'You' },
];

export function Sidebar({ running, plan }) {
  const { user, isAdmin, logout } = useAuth();
  const used = plan?.botsUsed || 0;
  const total = plan?.botsTotal || 0;
  const usage = total ? Math.min(100, Math.round((used / total) * 100)) : 0;

  return (
    <aside className="sidebar">
      <div className="brand">
        <div className="brand-mark">
          <Zap size={19} strokeWidth={2.6} fill="currentColor" />
        </div>
        <div className="brand-text">
          <div className="brand-name">NEXUS</div>
          <div className="brand-sub">kohli mods</div>
        </div>
      </div>

      <div className="side-scroll">
        {NAV_GROUPS.map((group) => (
          <div className="nav-group" key={group.label}>
            <div className="nav-label">{group.label}</div>
            {group.items
              .filter((it) => !it.admin || isAdmin)
              .map((it) => (
                <NavLink key={it.to} to={it.to} end={it.end} className={({ isActive }) => cx('nav-item', isActive && 'active')}>
                  <it.icon />
                  <span>{it.label}</span>
                  {it.to === '/fleet' && running > 0 ? <span className="nav-badge hot">{running}</span> : null}
                  {it.to === '/admin' ? <span className="nav-badge">root</span> : null}
                </NavLink>
              ))}
          </div>
        ))}
      </div>

      <div className="side-foot">
        <div className="plan-card">
          <div className="row between">
            <h5>{plan?.name || 'Free tier'}</h5>
            <Crown size={13} style={{ color: 'var(--amber)' }} />
          </div>
          <p>
            {used}/{total || '∞'} bot slots used
          </p>
          <div className="plan-bar">
            <i style={{ width: `${usage}%` }} />
          </div>
          <Link to="/billing" className="tiny" style={{ color: 'var(--accent-2)', fontWeight: 600 }}>
            Upgrade plan →
          </Link>
        </div>

        <div className="userchip" onClick={logout} title="Sign out">
          <Avatar name={user?.name} email={user?.email} />
          <div className="userchip-meta">
            <div className="userchip-name">{user?.name || 'Operator'}</div>
            <div className="userchip-role">{isAdmin ? 'owner' : 'member'}</div>
          </div>
          <LogOut size={14} style={{ marginLeft: 'auto', opacity: 0.5 }} />
        </div>
      </div>
    </aside>
  );
}

export function Topbar({ title, crumb, onOpenPalette, notices = [] }) {
  const [bell, setBell] = useState(false);
  const { user, isAdmin } = useAuth();
  const unread = notices.length;

  return (
    <header className="topbar">
      <div>
        <div className="crumb">{crumb || 'nexus · control plane'}</div>
        <h1>{title}</h1>
      </div>
      <div className="top-actions">
        <button className="searchbtn" onClick={onOpenPalette}>
          <Search size={15} />
          <span>Search or jump…</span>
          <span className="kbd">⌘K</span>
        </button>

        <div style={{ position: 'relative' }}>
          <IconButton icon={Bell} label="Notifications" onClick={() => setBell((v) => !v)} />
          {unread ? (
            <span
              style={{
                position: 'absolute', top: 4, right: 4, width: 7, height: 7, borderRadius: 99,
                background: 'var(--rose)', boxShadow: '0 0 8px var(--rose)',
              }}
            />
          ) : null}
          <AnimatePresence>
            {bell ? (
              <>
                <div style={{ position: 'fixed', inset: 0, zIndex: 40 }} onClick={() => setBell(false)} />
                <motion.div
                  initial={{ opacity: 0, y: -8, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6, scale: 0.98 }}
                  className="card"
                  style={{ position: 'absolute', right: 0, top: 44, width: 320, zIndex: 50, padding: 8 }}
                >
                  <div className="tiny muted" style={{ padding: '8px 10px', letterSpacing: '.14em', textTransform: 'uppercase' }}>
                    Broadcasts
                  </div>
                  {notices.length === 0 ? (
                    <div className="tiny muted" style={{ padding: '14px 10px' }}>No announcements. All quiet.</div>
                  ) : (
                    notices.map((n) => (
                      <div key={n.id} style={{ padding: '10px', borderTop: '1px solid var(--stroke)' }}>
                        <div className="row between">
                          <b style={{ fontSize: 12.5 }}>{n.title}</b>
                          <Badge tone={n.level === 'critical' ? 'red' : n.level === 'warn' ? 'amber' : 'cyan'}>{n.level}</Badge>
                        </div>
                        <div className="tiny muted" style={{ marginTop: 4, lineHeight: 1.5 }}>{n.body}</div>
                      </div>
                    ))
                  )}
                  {isAdmin ? (
                    <Link to="/admin" className="tiny" style={{ display: 'block', padding: '10px', color: 'var(--accent-2)' }} onClick={() => setBell(false)}>
                      Manage broadcasts →
                    </Link>
                  ) : null}
                </motion.div>
              </>
            ) : null}
          </AnimatePresence>
        </div>

        <div className="hide-sm">
          <Avatar name={user?.name} email={user?.email} size="sm" />
        </div>
      </div>
    </header>
  );
}

export function MobileNav() {
  return (
    <nav className="mobile-nav">
      <div className="mn-inner">
        {MOBILE_ITEMS.map((it) => (
          <NavLink key={it.to} to={it.to} end={it.end} className={({ isActive }) => cx('mn-item', isActive && 'active')}>
            <it.icon />
            {it.label}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}

export function CommandPalette({ open, onClose }) {
  const [q, setQ] = useState('');
  const [idx, setIdx] = useState(0);
  const nav = useNavigate();
  const { isAdmin, logout } = useAuth();
  const inputRef = useRef(null);

  const commands = useMemo(() => {
    const navCmds = NAV_GROUPS.flatMap((g) =>
      g.items
        .filter((i) => !i.admin || isAdmin)
        .map((i) => ({ id: `nav-${i.to}`, label: i.label, hint: g.label, icon: i.icon, run: () => nav(i.to) })),
    );
    return [
      ...navCmds,
      { id: 'new-bot', label: 'Deploy a new bot', hint: 'Action', icon: Rocket, run: () => nav('/deploy') },
      { id: 'gen-key', label: 'Generate licence keys', hint: 'Action', icon: KeyRound, run: () => nav('/licenses') },
      { id: 'ticket', label: 'Open a support ticket', hint: 'Action', icon: Headphones, run: () => nav('/support') },
      { id: 'sec', label: 'Security & sessions', hint: 'Settings', icon: ShieldCheck, run: () => nav('/settings?tab=security') },
      { id: 'signout', label: 'Sign out', hint: 'Account', icon: LogOut, run: logout },
    ];
  }, [nav, isAdmin, logout]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return commands.slice(0, 8);
    return commands.filter((c) => (c.label + ' ' + c.hint).toLowerCase().includes(needle)).slice(0, 9);
  }, [q, commands]);

  useEffect(() => {
    if (open) {
      setQ('');
      setIdx(0);
      setTimeout(() => inputRef.current?.focus(), 60);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setIdx((i) => Math.min(i + 1, filtered.length - 1));
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setIdx((i) => Math.max(i - 1, 0));
      }
      if (e.key === 'Enter') {
        const cmd = filtered[idx];
        if (cmd) {
          onClose();
          cmd.run();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, filtered, idx, onClose]);

  return (
    <AnimatePresence>
      {open ? (
        <motion.div className="cmd-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
          <motion.div className="cmd" initial={{ opacity: 0, y: -16, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -12, scale: 0.98 }} transition={{ type: 'spring', stiffness: 420, damping: 32 }}>
            <div className="cmd-input-row">
              <Command size={16} style={{ color: 'var(--accent-2)' }} />
              <input ref={inputRef} className="cmd-input" placeholder="Jump to, deploy, generate…" value={q} onChange={(e) => { setQ(e.target.value); setIdx(0); }} />
              <span className="kbd">esc</span>
            </div>
            <div className="cmd-list">
              <div className="cmd-label">{q ? 'Results' : 'Suggested'}</div>
              {filtered.map((c, i) => (
                <div
                  key={c.id}
                  className={cx('cmd-item', i === idx && 'active')}
                  onMouseEnter={() => setIdx(i)}
                  onClick={() => { onClose(); c.run(); }}
                >
                  <c.icon />
                  <span>{c.label}</span>
                  <span className="kbd">{c.hint}</span>
                </div>
              ))}
              {filtered.length === 0 ? <div className="cmd-item">Nothing matched. Try "deploy" or "licence".</div> : null}
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

export function PageTransition({ children }) {
  const loc = useLocation();
  return (
    <motion.div
      key={loc.pathname}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
      className="page"
    >
      {children}
    </motion.div>
  );
}

export function BackLink({ to, label }) {
  return (
    <Link to={to} className="row tiny" style={{ color: 'var(--text-3)', gap: 5, marginBottom: 4 }}>
      <X size={12} /> {label}
    </Link>
  );
}

export const ICONS = { Activity, Users, Cpu, Sparkles, BadgeIndianRupee };
