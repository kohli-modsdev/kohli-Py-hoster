import { motion } from 'framer-motion';
import {
  ArrowRight,
  Activity,
  Eye,
  EyeOff,
  Fingerprint,
  Lock,
  Mail,
  Rocket,
  ShieldCheck,
  Sparkles,
  User,
  Zap,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAuth } from '../lib/auth.jsx';
import { requestPasswordReset } from '../lib/api.js';
import { passwordScore } from '../lib/utils.js';
import { Button, Field, Input, Modal, toast } from '../components/ui.jsx';

const LOG_LINES = [
  ['t-sys', '[nexus] control plane online · region ap-south-1'],
  ['t-ok', '[bot:kohli-main] runtime python3.11 attached'],
  ['t-ok', '[bot:shop-sync] heartbeat 21ms · 0 restarts'],
  ['t-warn', '[watchdog] memory drift on bot:notify — recycled'],
  ['t-sys', '[licence] new key KX-7DAY-8F3Q issued'],
  ['t-ok', '[deploy] build 3.0.0 shipped in 11.4s'],
];

export default function Login() {
  const { login, register } = useAuth();
  const [mode, setMode] = useState('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [lines, setLines] = useState(LOG_LINES.slice(0, 2));
  const [forgot, setForgot] = useState(false);
  const [resetMail, setResetMail] = useState('');
  const [resetBusy, setResetBusy] = useState(false);

  useEffect(() => {
    const id = setInterval(() => {
      setLines((prev) => {
        if (prev.length >= LOG_LINES.length) return LOG_LINES.slice(0, 2);
        return LOG_LINES.slice(0, prev.length + 1);
      });
    }, 1400);
    return () => clearInterval(id);
  }, []);

  const score = passwordScore(password);

  async function submit(e) {
    e.preventDefault();
    setError('');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
      setError('Enter a valid email address.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (mode === 'signup' && score < 2) {
      setError('Use a stronger password — add numbers or symbols.');
      return;
    }
    setBusy(true);
    try {
      if (mode === 'signin') {
        await login(email, password);
        toast('Signed in. Welcome back, operator.', 'ok');
      } else {
        await register({ email, password, name: name.trim() || email.split('@')[0] });
        toast('Account created. Your control plane is ready.', 'ok');
      }
    } catch (err) {
      const msg = String(err.message || '');
      if (/failed to authenticate|invalid/i.test(msg)) setError('Wrong email or password.');
      else if (/already|unique/i.test(msg)) setError('That email is already registered — sign in instead.');
      else setError(msg || 'Something went wrong. Try again.');
    } finally {
      setBusy(false);
    }
  }

  async function sendReset() {
    setResetBusy(true);
    try {
      await requestPasswordReset(resetMail.trim().toLowerCase());
      toast('Reset link sent if the account exists.', 'ok');
      setForgot(false);
    } catch (err) {
      toast(err.message || 'Could not send reset link.', 'err');
    } finally {
      setResetBusy(false);
    }
  }

  return (
    <div className="auth">
      <div className="auth-visual">
        <div className="halo" />
        <div className="halo" />
        <div className="halo" />
        <div className="orbit">
          <motion.i animate={{ rotate: 360 }} transition={{ duration: 18, repeat: Infinity, ease: 'linear' }} style={{ transformOrigin: '310px 310px', marginLeft: "-310px", marginTop: "-310px" }}>
            <span style={{ position: 'absolute', left: 620, top: 305 }} />
          </motion.i>
        </div>

        <div className="row" style={{ gap: 12, position: 'relative' }}>
          <div className="brand-mark" style={{ width: 42, height: 42 }}>
            <Zap size={20} strokeWidth={2.6} fill="currentColor" />
          </div>
          <div>
            <div className="brand-name" style={{ fontSize: 19 }}>NEXUS</div>
            <div className="brand-sub">kohli mods · control plane</div>
          </div>
        </div>

        <div style={{ position: 'relative', maxWidth: 520 }}>
          <motion.h2
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            style={{ fontSize: 46, lineHeight: 1.05, letterSpacing: '-0.04em', fontWeight: 600 }}
          >
            Your bots <span className="grad-text">never sleep</span>.<br />
            You finally can.
          </motion.h2>
          <motion.p
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            style={{ marginTop: 16, color: 'var(--text-2)', fontSize: 14.5, lineHeight: 1.65, maxWidth: 440 }}
          >
            Live telemetry, one-tap deploys, watchdog restarts, licence engine and a full admin suite — one glass panel for
            every process you run.
          </motion.p>

          <div className="row wrap" style={{ marginTop: 22, gap: 8 }}>
            {[
              [Activity, 'Live telemetry'],
              [ShieldCheck, 'Hardened auth'],
              [Rocket, 'One-tap deploy'],
              [Sparkles, 'Watchdog 24/7'],
            ].map(([Ico, label], i) => (
              <motion.span
                key={label}
                className="pill"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 + i * 0.07 }}
              >
                <Ico size={13} style={{ color: 'var(--accent-2)' }} /> {label}
              </motion.span>
            ))}
          </div>

          <motion.div
            className="card"
            initial={{ opacity: 0, y: 22 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.45 }}
            style={{ marginTop: 26, padding: 14, background: 'rgba(4,6,12,.72)' }}
          >
            <div className="row between" style={{ marginBottom: 8 }}>
              <span className="tiny muted mono">live · node-01</span>
              <span className="row tiny" style={{ gap: 5, color: 'var(--mint)' }}>
                <i className="dot green" /> operational
              </span>
            </div>
            <div className="mono" style={{ fontSize: 11.4, lineHeight: 1.9, minHeight: 96 }}>
              {lines.map((l, i) => (
                <motion.div key={i + l[1]} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} className={l[0]}>
                  {l[1]}
                </motion.div>
              ))}
            </div>
          </motion.div>
        </div>

        <div className="row tiny muted" style={{ gap: 18, position: 'relative' }}>
          <span>© 2026 Kohli Mods</span>
          <span>·</span>
          <span>99.98% uptime (30d)</span>
          <span>·</span>
          <span>256-bit TLS</span>
        </div>
      </div>

      <div className="auth-panel">
        <motion.div className="auth-card" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
          <div>
            <h2>{mode === 'signin' ? 'Welcome back' : 'Create your account'}</h2>
            <p className="muted" style={{ fontSize: 13, marginTop: 6 }}>
              {mode === 'signin' ? 'Sign in to your hosting control plane.' : 'Free tier includes 2 bot slots and live logs.'}
            </p>
          </div>

          <div className="auth-tabs">
            <button className={mode === 'signin' ? 'active' : ''} onClick={() => { setMode('signin'); setError(''); }}>Sign in</button>
            <button className={mode === 'signup' ? 'active' : ''} onClick={() => { setMode('signup'); setError(''); }}>Sign up</button>
          </div>

          <form onSubmit={submit} style={{ display: 'grid', gap: 13 }}>
            {mode === 'signup' ? (
              <Field label="Display name">
                <div style={{ position: 'relative' }}>
                  <User size={15} style={{ position: 'absolute', left: 12, top: 13, color: 'var(--text-3)' }} />
                  <Input style={{ paddingLeft: 35 }} placeholder="Kohli" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
                </div>
              </Field>
            ) : null}

            <Field label="Email">
              <div style={{ position: 'relative' }}>
                <Mail size={15} style={{ position: 'absolute', left: 12, top: 13, color: 'var(--text-3)' }} />
                <Input
                  style={{ paddingLeft: 35 }}
                  type="email"
                  placeholder="you@domain.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                  required
                />
              </div>
            </Field>

            <Field label="Password" hint={mode === 'signup' ? undefined : ''}>
              <div style={{ position: 'relative' }}>
                <Lock size={15} style={{ position: 'absolute', left: 12, top: 13, color: 'var(--text-3)' }} />
                <Input
                  style={{ paddingLeft: 35, paddingRight: 40 }}
                  type={show ? 'text' : 'password'}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShow((v) => !v)}
                  className="icon-btn"
                  style={{ position: 'absolute', right: 4, top: 4, width: 32, height: 32, border: 'none', background: 'transparent' }}
                  aria-label="Toggle password"
                >
                  {show ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </Field>

            {mode === 'signup' ? (
              <div className="row" style={{ gap: 5 }}>
                {[0, 1, 2, 3, 4].map((i) => (
                  <span
                    key={i}
                    style={{
                      flex: 1, height: 4, borderRadius: 99,
                      background: i < score ? (score <= 2 ? 'var(--amber)' : 'var(--mint)') : 'rgba(255,255,255,.1)',
                      transition: 'background .25s',
                    }}
                  />
                ))}
                <span className="tiny muted" style={{ marginLeft: 6 }}>{['very weak', 'weak', 'okay', 'good', 'strong', 'fortress'][score]}</span>
              </div>
            ) : null}

            {error ? <div className="err" style={{ display: 'flex', gap: 6, alignItems: 'center' }}>{error}</div> : null}

            <Button variant="primary" type="submit" loading={busy} style={{ height: 44, marginTop: 2 }}>
              {mode === 'signin' ? 'Sign in' : 'Create account'} <ArrowRight size={15} />
            </Button>
          </form>

          <div className="row between" style={{ fontSize: 12 }}>
            <button
              className="tiny"
              style={{ background: 'none', border: 'none', color: 'var(--text-3)', cursor: 'pointer', padding: 0 }}
              onClick={() => { setForgot(true); setResetMail(email); }}
            >
              Forgot password?
            </button>
            <span className="tiny muted row" style={{ gap: 5 }}>
              <Fingerprint size={12} /> sessions expire in 12h
            </span>
          </div>

          <div className="divider" />
          <p className="tiny muted" style={{ lineHeight: 1.6 }}>
            Protected by rate-limited login, idle auto-lock and encrypted transport. Never share your credentials — the panel
            will never ask for them in chat.
          </p>
        </motion.div>
      </div>

      <Modal
        open={forgot}
        onClose={() => setForgot(false)}
        title="Reset your password"
        footer={
          <>
            <Button onClick={() => setForgot(false)}>Cancel</Button>
            <Button variant="primary" loading={resetBusy} onClick={sendReset}>Send reset link</Button>
          </>
        }
      >
        <Field label="Account email" hint="We'll email a one-time reset link if the account exists.">
          <Input type="email" value={resetMail} onChange={(e) => setResetMail(e.target.value)} placeholder="you@domain.com" />
        </Field>
      </Modal>
    </div>
  );
}
