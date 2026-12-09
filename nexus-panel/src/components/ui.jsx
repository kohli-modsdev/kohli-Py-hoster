import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, Check, CheckCircle2, Copy, Info, Loader2, X, XCircle } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { copy as doCopy } from '../lib/utils.js';

/* ── toast bus ────────────────────────────────────────────────────── */
const TOAST_EVT = 'nx:toast';
export function toast(message, kind = 'ok', ms = 3400) {
  window.dispatchEvent(new CustomEvent(TOAST_EVT, { detail: { message, kind, ms, id: Math.random().toString(36).slice(2) } }));
}

export function Toaster() {
  const [items, setItems] = useState([]);
  useEffect(() => {
    const onToast = (e) => {
      const t = e.detail;
      setItems((prev) => [...prev.slice(-3), t]);
      setTimeout(() => setItems((prev) => prev.filter((x) => x.id !== t.id)), t.ms);
    };
    window.addEventListener(TOAST_EVT, onToast);
    return () => window.removeEventListener(TOAST_EVT, onToast);
  }, []);

  const icon = { ok: CheckCircle2, err: XCircle, info: Info, warn: AlertTriangle };

  return (
    <div className="toast-wrap">
      <AnimatePresence>
        {items.map((t) => {
          const Ico = icon[t.kind] || Info;
          return (
            <motion.div
              key={t.id}
              className={`toast ${t.kind}`}
              initial={{ opacity: 0, y: 18, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.97 }}
              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            >
              <Ico />
              <span>{t.message}</span>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}

/* ── buttons ──────────────────────────────────────────────────────── */
export function Button({ children, variant = 'default', size, loading, icon: Ico, className = '', ...rest }) {
  const cls = [
    'btn',
    variant === 'primary' ? 'btn-primary' : '',
    variant === 'ghost' ? 'btn-ghost' : '',
    variant === 'danger' ? 'btn-danger' : '',
    size === 'sm' ? 'btn-sm' : size === 'xs' ? 'btn-xs' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');
  return (
    <button className={cls} disabled={rest.disabled || loading} {...rest}>
      {loading ? <Loader2 className="spin" /> : Ico ? <Ico /> : null}
      {children}
    </button>
  );
}

export function IconButton({ icon: Ico, label, className = '', ...rest }) {
  return (
    <button className={`icon-btn ${className}`} aria-label={label} title={label} {...rest}>
      <Ico />
    </button>
  );
}

/* ── surface ──────────────────────────────────────────────────────── */
export function Card({ children, className = '', hover = true, ...rest }) {
  const ref = useRef(null);
  const onMove = (e) => {
    if (!hover || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    ref.current.style.setProperty('--mx', `${e.clientX - r.left}px`);
    ref.current.style.setProperty('--my', `${e.clientY - r.top}px`);
  };
  return (
    <div ref={ref} onMouseMove={onMove} className={`card ${className}`} {...rest}>
      {children}
    </div>
  );
}

export function SectionHead({ title, sub, right }) {
  return (
    <div className="row between" style={{ gap: 12, flexWrap: 'wrap' }}>
      <div>
        <div className="card-title" style={{ fontSize: 14 }}>{title}</div>
        {sub ? <div className="card-sub" style={{ marginTop: 3 }}>{sub}</div> : null}
      </div>
      {right}
    </div>
  );
}

/* ── badges ───────────────────────────────────────────────────────── */
export function Badge({ tone = 'slate', children, dot }) {
  const toneClass = { green: 'green', red: 'red', amber: 'amber', violet: 'violet', cyan: 'cyan', slate: 'slate' }[tone] || 'slate';
  return (
    <span className={`badge ${toneClass}`}>
      {dot ? <i className={`dot ${dot}`} /> : null}
      {children}
    </span>
  );
}

export function StatusPill({ status }) {
  const map = {
    running: ['green', 'Live'],
    stopped: ['slate', 'Idle'],
    crashed: ['red', 'Crashed'],
    pending: ['amber', 'Queued'],
    deploying: ['cyan', 'Deploying'],
  };
  const [tone, label] = map[status] || map.stopped;
  return (
    <span className={`badge ${tone}`}>
      <i className={`dot ${status === 'running' ? 'green' : status === 'crashed' ? 'red' : status === 'pending' ? 'amber' : 'slate'}`} />
      {label}
    </span>
  );
}

/* ── form ─────────────────────────────────────────────────────────── */
export function Field({ label, hint, error, children }) {
  return (
    <label className="field">
      {label ? <span className="label">{label}</span> : null}
      {children}
      {error ? <span className="err">{error}</span> : hint ? <span className="hint">{hint}</span> : null}
    </label>
  );
}

export function Input(props) {
  return <input className="input" {...props} />;
}

export function Textarea(props) {
  return <textarea className="textarea" {...props} />;
}

export function Select({ options = [], ...rest }) {
  return (
    <select className="select" {...rest}>
      {options.map((o) => (
        <option key={o.value ?? o} value={o.value ?? o}>
          {o.label ?? o}
        </option>
      ))}
    </select>
  );
}

export function Switch({ checked, onChange, label }) {
  return (
    <button
      type="button"
      className={`switch ${checked ? 'on' : ''}`}
      onClick={() => onChange(!checked)}
      aria-pressed={checked}
      aria-label={label}
    />
  );
}

/* ── tabs ─────────────────────────────────────────────────────────── */
export function Tabs({ value, onChange, items }) {
  return (
    <div className="tabs" role="tablist">
      {items.map((it) => {
        const on = it.value === value;
        return (
          <button key={it.value} className={`tab ${on ? 'active' : ''}`} onClick={() => onChange(it.value)} role="tab">
            {on ? <motion.span layoutId={`tab-${items.map((x) => x.value).join('')}`} className="tab-pill" /> : null}
            <span>{it.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/* ── modal ────────────────────────────────────────────────────────── */
export function Modal({ open, onClose, title, children, footer, width }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose && onClose();
    if (open) window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          className="overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onMouseDown={(e) => e.target === e.currentTarget && onClose && onClose()}
        >
          <motion.div
            className="modal"
            style={width ? { width } : undefined}
            initial={{ opacity: 0, y: 26, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 14, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 360, damping: 30 }}
          >
            <div className="modal-head">
              <h3>{title}</h3>
              <div className="spacer" />
              <IconButton icon={X} label="Close" onClick={onClose} />
            </div>
            <div className="modal-body">{children}</div>
            {footer ? <div className="modal-foot">{footer}</div> : null}
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

/* ── states ───────────────────────────────────────────────────────── */
export function Skeleton({ h = 14, w = '100%', r = 8, style }) {
  return <div className="skel" style={{ height: h, width: w, borderRadius: r, ...style }} />;
}

export function Empty({ icon: Ico = Info, title, text, action }) {
  return (
    <div className="empty">
      <div className="empty-ico">{Ico ? <Ico size={22} /> : null}</div>
      <h4>{title}</h4>
      {text ? <p>{text}</p> : null}
      {action}
    </div>
  );
}

export function ProgressBar({ value = 0, tone }) {
  const v = Math.max(0, Math.min(100, Number(value) || 0));
  return (
    <div style={{ height: 6, borderRadius: 99, background: 'rgba(255,255,255,.08)', overflow: 'hidden' }}>
      <motion.div
        initial={{ width: 0 }}
        animate={{ width: `${v}%` }}
        transition={{ type: 'spring', stiffness: 120, damping: 22 }}
        style={{
          height: '100%',
          borderRadius: 99,
          background: tone === 'red'
            ? 'linear-gradient(90deg,#fb7185,#f43f5e)'
            : tone === 'amber'
              ? 'linear-gradient(90deg,#fbbf24,#f97316)'
              : 'linear-gradient(90deg,var(--accent),var(--accent-2))',
          boxShadow: '0 0 12px var(--glow)',
        }}
      />
    </div>
  );
}

export function CopyButton({ value, label = 'Copy', size = 'xs' }) {
  const [done, setDone] = useState(false);
  return (
    <Button
      size={size}
      variant="ghost"
      icon={done ? Check : Copy}
      onClick={async () => {
        const ok = await doCopy(value);
        if (ok) {
          setDone(true);
          setTimeout(() => setDone(false), 1600);
        } else {
          toast('Could not copy — select the text manually.', 'err');
        }
      }}
    >
      {done ? 'Copied' : label}
    </Button>
  );
}

export function Avatar({ name, email, size }) {
  const src = (name || email || 'N').trim();
  const bits = src.split(/[\s._-]+/).filter(Boolean);
  const ini = (bits.length >= 2 ? bits[0][0] + bits[1][0] : src.slice(0, 2)).toUpperCase();
  return <div className={`avatar ${size || ''}`}>{ini}</div>;
}

export function StatCard({ icon: Ico, label, value, suffix, foot, delay = 0 }) {
  return (
    <motion.div
      className="card stat"
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, type: 'spring', stiffness: 220, damping: 26 }}
    >
      <div className="stat-top">
        <div className="stat-ico">{Ico ? <Ico /> : null}</div>
        <span className="stat-label">{label}</span>
      </div>
      <div className="stat-val">
        {value}
        {suffix ? <small>{suffix}</small> : null}
      </div>
      {foot ? <div className="stat-foot">{foot}</div> : null}
    </motion.div>
  );
}
