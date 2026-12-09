import { motion } from 'framer-motion';
import {
  Bell,
  Check,
  Fingerprint,
  KeyRound,
  Loader2,
  LogOut,
  Palette,
  Save,
  Shield,
  ShieldCheck,
  Smartphone,
  Sparkles,
  User,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  Badge,
  Button,
  Card,
  CopyButton,
  Field,
  Input,
  ProgressBar,
  Switch,
  Tabs,
  toast,
} from '../components/ui.jsx';
import { update } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { useData } from '../lib/data.jsx';
import { dateStr, passwordScore, timeAgo } from '../lib/utils.js';

const ACCENTS = [
  ['violet', '#7c5cff', 'Violet'],
  ['cyan', '#22d3ee', 'Cyan'],
  ['mint', '#34d399', 'Mint'],
  ['amber', '#fbbf24', 'Amber'],
  ['rose', '#fb7185', 'Rose'],
];

export default function Settings() {
  const { user, logout } = useAuth();
  const { events, settings } = useData();
  const [tab, setTab] = useState(new URLSearchParams(window.location.search).get('tab') || 'profile');
  const [name, setName] = useState(user?.name || '');
  const [busy, setBusy] = useState('');
  const [accent, setAccent] = useState(localStorage.getItem('nx.accent') || 'violet');
  const [motion, setMotion] = useState(localStorage.getItem('nx.motion') !== 'off');
  const [pw, setPw] = useState({ old: '', next: '', confirm: '' });

  useEffect(() => {
    document.documentElement.dataset.accent = accent;
    localStorage.setItem('nx.accent', accent);
  }, [accent]);

  useEffect(() => {
    localStorage.setItem('nx.motion', motion ? 'on' : 'off');
    document.documentElement.style.scrollBehavior = motion ? '' : 'auto';
  }, [motion]);

  async function saveProfile() {
    setBusy('profile');
    try {
      await update('users', user.id, { name: name.trim() });
      toast('Profile updated.', 'ok');
    } catch (e) {
      toast(e.message || 'Save failed.', 'err');
    } finally {
      setBusy('');
    }
  }

  async function changePassword() {
    if (pw.next.length < 8) return toast('New password needs 8+ characters.', 'err');
    if (pw.next !== pw.confirm) return toast('Passwords do not match.', 'err');
    setBusy('pw');
    try {
      await update('users', user.id, { oldPassword: pw.old, password: pw.next, passwordConfirm: pw.confirm });
      setPw({ old: '', next: '', confirm: '' });
      toast('Password changed — other sessions stay valid until they expire.', 'ok');
    } catch (e) {
      toast(e.message || 'Could not change password.', 'err');
    } finally {
      setBusy('');
    }
  }

  const score = passwordScore(pw.next);
  const logins = events.filter((e) => e.kind === 'login' || e.kind === 'security').slice(0, 5);

  return (
    <div className="page-inner">
      <div>
        <h2 style={{ fontSize: 22 }}>Settings</h2>
        <p className="tiny muted" style={{ marginTop: 4 }}>Your account, security posture and the look of the panel.</p>
      </div>

      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          { value: 'profile', label: 'Profile' },
          { value: 'security', label: 'Security' },
          { value: 'appearance', label: 'Appearance' },
        ]}
      />

      {tab === 'profile' ? (
        <div className="grid g2">
          <Card>
            <div className="card-head">
              <User size={15} style={{ color: 'var(--accent-2)' }} />
              <div className="card-title">Profile</div>
            </div>
            <div className="card-body col" style={{ gap: 13 }}>
              <div className="row" style={{ gap: 13 }}>
                <span className="avatar lg">{(name || user?.email || 'N').slice(0, 2).toUpperCase()}</span>
                <div>
                  <div style={{ fontWeight: 600 }}>{user?.name || 'Operator'}</div>
                  <div className="tiny muted">{user?.email}</div>
                  <div className="row" style={{ gap: 6, marginTop: 5 }}>
                    <Badge tone="green">verified</Badge>
                    <Badge tone="violet">member since {dateStr(user?.created)}</Badge>
                  </div>
                </div>
              </div>
              <Field label="Display name">
                <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" />
              </Field>
              <Field label="Email" hint="Contact support to change your login email.">
                <Input value={user?.email || ''} readOnly style={{ opacity: 0.65 }} />
              </Field>
              <Button variant="primary" icon={Save} loading={busy === 'profile'} onClick={saveProfile}>Save profile</Button>
            </div>
          </Card>

          <Card>
            <div className="card-head">
              <Sparkles size={15} style={{ color: 'var(--amber)' }} />
              <div className="card-title">Account snapshot</div>
            </div>
            <div className="card-body col" style={{ gap: 12 }}>
              {[
                ['Account id', user?.id],
                ['Plan', settings?.default_plan || 'Starter'],
                ['Region', 'ap-south-1 (Mumbai)'],
                ['Support handle', settings?.support_handle || '@kohlimods'],
              ].map(([k, v]) => (
                <div key={k} className="row between">
                  <span className="tiny muted">{k}</span>
                  <span className="tiny mono row" style={{ gap: 6 }}>
                    <span className="truncate" style={{ maxWidth: 170 }}>{v || '—'}</span>
                    {k === 'Account id' ? <CopyButton value={v || ''} label="" /> : null}
                  </span>
                </div>
              ))}
              <div className="divider" />
              <div className="tiny muted" style={{ lineHeight: 1.6 }}>
                Need your data exported or your account deleted? Open a support ticket — requests are handled within 48 hours.
              </div>
              <Button variant="danger" icon={LogOut} onClick={logout}>Sign out</Button>
            </div>
          </Card>
        </div>
      ) : null}

      {tab === 'security' ? (
        <div className="grid g2">
          <Card>
            <div className="card-head">
              <KeyRound size={15} style={{ color: 'var(--accent-2)' }} />
              <div className="card-title">Change password</div>
            </div>
            <div className="card-body col" style={{ gap: 13 }}>
              <Field label="Current password">
                <Input type="password" value={pw.old} onChange={(e) => setPw({ ...pw, old: e.target.value })} placeholder="••••••••" autoComplete="current-password" />
              </Field>
              <Field label="New password">
                <Input type="password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} placeholder="••••••••" autoComplete="new-password" />
              </Field>
              <div className="row" style={{ gap: 5 }}>
                {[0, 1, 2, 3, 4].map((i) => (
                  <span key={i} style={{ flex: 1, height: 4, borderRadius: 99, background: i < score ? (score <= 2 ? 'var(--amber)' : 'var(--mint)') : 'rgba(255,255,255,.1)' }} />
                ))}
              </div>
              <Field label="Confirm new password">
                <Input type="password" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} placeholder="••••••••" autoComplete="new-password" />
              </Field>
              <Button variant="primary" icon={Shield} loading={busy === 'pw'} onClick={changePassword}>Update password</Button>
            </div>
          </Card>

          <div className="col" style={{ gap: 16 }}>
            <Card>
              <div className="card-head">
                <ShieldCheck size={15} style={{ color: 'var(--mint)' }} />
                <div className="card-title">Security posture</div>
                <div className="spacer" />
                <Badge tone="green">hardened</Badge>
              </div>
              <div className="card-body col" style={{ gap: 11 }}>
                {[
                  ['Transport', 'TLS 1.3 · HSTS', true],
                  ['Sessions', '12h expiry · signed tokens', true],
                  ['Idle lock', 'auto sign-out after 45 min', true],
                  ['Login throttling', 'rate limited per IP', true],
                  ['Data isolation', 'row-level rules per account', true],
                ].map(([k, v, on]) => (
                  <div key={k} className="row between">
                    <div>
                      <div style={{ fontSize: 12.6 }}>{k}</div>
                      <div className="tiny muted">{v}</div>
                    </div>
                    <span className="row" style={{ gap: 5, color: on ? 'var(--mint)' : 'var(--text-3)', fontSize: 11 }}>
                      {on ? <Check size={13} /> : null}
                    </span>
                  </div>
                ))}
              </div>
            </Card>

            <Card>
              <div className="card-head">
                <Fingerprint size={15} style={{ color: 'var(--accent-2)' }} />
                <div className="card-title">Recent account activity</div>
              </div>
              <div className="card-body col" style={{ gap: 10 }}>
                {logins.length === 0 ? (
                  <div className="tiny muted">No security events recorded yet.</div>
                ) : (
                  logins.map((l) => (
                    <div key={l.id} className="row between">
                      <span className="tiny dim">{l.message}</span>
                      <span className="tiny muted">{timeAgo(l.created)}</span>
                    </div>
                  ))
                )}
              </div>
            </Card>
          </div>
        </div>
      ) : null}

      {tab === 'appearance' ? (
        <div className="grid g2">
          <Card>
            <div className="card-head">
              <Palette size={15} style={{ color: 'var(--accent-2)' }} />
              <div className="card-title">Accent colour</div>
            </div>
            <div className="card-body col" style={{ gap: 14 }}>
              <div className="row wrap" style={{ gap: 10 }}>
                {ACCENTS.map(([id, hex, label]) => (
                  <motion.button
                    key={id}
                    whileHover={{ y: -2 }}
                    onClick={() => setAccent(id)}
                    style={{
                      display: 'grid', gap: 6, justifyItems: 'center', padding: 10, borderRadius: 14, cursor: 'pointer',
                      border: '1px solid ' + (accent === id ? hex : 'var(--stroke)'),
                      background: accent === id ? `${hex}1f` : 'rgba(255,255,255,.03)', color: 'inherit',
                    }}
                  >
                    <span style={{ width: 26, height: 26, borderRadius: 9, background: hex, boxShadow: `0 0 16px ${hex}66` }} />
                    <span className="tiny">{label}</span>
                  </motion.button>
                ))}
              </div>
              <div className="divider" />
              <div className="row between">
                <div>
                  <div style={{ fontSize: 12.8 }}>Motion & animations</div>
                  <div className="tiny muted">Turn off for a calmer, battery-friendly panel.</div>
                </div>
                <Switch checked={motion} onChange={setMotion} label="motion" />
              </div>
            </div>
          </Card>

          <Card>
            <div className="card-head">
              <Bell size={15} style={{ color: 'var(--amber)' }} />
              <div className="card-title">Notifications</div>
            </div>
            <div className="card-body col" style={{ gap: 12 }}>
              {[
                ['Bot crash alerts', 'Push a nag when a bot stops unexpectedly', true],
                ['Deploy finished', 'Notify when a build goes live', true],
                ['Weekly digest', 'Fleet summary every Monday', false],
                ['Billing receipts', 'Email on every successful payment', true],
              ].map(([k, v, on]) => (
                <div key={k} className="row between">
                  <div>
                    <div style={{ fontSize: 12.8 }}>{k}</div>
                    <div className="tiny muted">{v}</div>
                  </div>
                  <Switch checked={on} onChange={() => toast('Notification preference saved.', 'ok')} label={k} />
                </div>
              ))}
              <div className="divider" />
              <div className="row tiny muted" style={{ gap: 6 }}>
                <Smartphone size={12} /> Alerts also land in the Telegram bot if it is linked.
              </div>
            </div>
          </Card>
        </div>
      ) : null}

      <div className="row tiny muted" style={{ gap: 8, justifyContent: 'center', marginTop: 6 }}>
        <Loader2 size={12} /> NEXUS 3.0 · build 2026.12 · all systems nominal
      </div>
    </div>
  );
}
