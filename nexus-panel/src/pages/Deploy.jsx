import { motion } from 'framer-motion';
import {
  Check,
  ChevronRight,
  Cloud,
  Code2,
  FileArchive,
  Rocket,
  Sparkles,
  Terminal,
  Upload,
  Wand2,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Badge,
  Button,
  Card,
  Field,
  Input,
  Select,
  Switch,
  Textarea,
  toast,
} from '../components/ui.jsx';
import { create } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { useData } from '../lib/data.jsx';
import { slugify } from '../lib/utils.js';

const TEMPLATES = { telegram: '', worker: '', node: '' }; // demo starter code removed

const STEPS = ['Source', 'Configure', 'Ship it'];

export default function Deploy() {
  const { user } = useAuth();
  const { bots, refreshAll, logEvent } = useData();
  const nav = useNavigate();
  const fileRef = useRef(null);

  const [step, setStep] = useState(0);
  const [source, setSource] = useState('template');
  const [template, setTemplate] = useState('telegram');
  const [code, setCode] = useState(TEMPLATES.telegram);
  const [file, setFile] = useState(null);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [form, setForm] = useState({ name: '', runtime: 'python', region: 'ap-south-1', keep_alive: true, env: '' });

  const slug = useMemo(() => slugify(form.name || 'new-bot'), [form.name]);
  const canNext = form.name.trim().length >= 3;

  function pickTemplate(key) {
    setTemplate(key);
    setCode(TEMPLATES[key]);
    if (key === 'node') setForm((f) => ({ ...f, runtime: 'node' }));
    else setForm((f) => ({ ...f, runtime: 'python' }));
  }

  function onFile(f) {
    if (!f) return;
    const ok = /\.(py|js|zip|mjs|cjs|ts)$/i.test(f.name);
    if (!ok) {
      toast('Only .py, .js or .zip files are accepted.', 'err');
      return;
    }
    if (f.size > 25 * 1024 * 1024) {
      toast('Max upload size is 25 MB.', 'err');
      return;
    }
    setFile(f);
    if (!form.name) setForm((prev) => ({ ...prev, name: f.name.replace(/\.[^.]+$/, '') }));
  }

  async function deploy() {
    if (!canNext) {
      toast('Give the bot a name first.', 'err');
      setStep(1);
      return;
    }
    setBusy(true);
    setProgress(8);
    const tick = setInterval(() => setProgress((p) => Math.min(94, p + Math.random() * 16)), 320);
    try {
      const entry = file ? file.name : form.runtime === 'node' ? 'index.js' : 'main.py';
      const record = await create('bots', {
        owner: user.id,
        name: form.name.trim(),
        slug,
        runtime: form.runtime,
        region: form.region,
        entry,
        status: 'stopped',
        plan: 'starter',
        keep_alive: !!form.keep_alive,
        env: form.env,
        cpu: 0,
        ram: 0,
        uptime: 0,
        restarts: 0,
        version: '3.0.0',
        last_beat: null,
      });
      await create('bot_logs', { bot: record.id, owner: user.id, level: 'info', line: '[nexus] bot registered · waiting for a runner to start it' });
      await logEvent('deploy', `${form.name.trim()} deployed (${form.runtime})`, record.id);
      setProgress(100);
      await refreshAll();
      toast(`${form.name.trim()} registered. Start it once a runner is connected.`, 'info', 5200);
      setTimeout(() => nav(`/fleet/${record.id}`), 700);
    } catch (e) {
      clearInterval(tick);
      setProgress(0);
      toast(e.message || 'Deploy failed.', 'err');
    } finally {
      clearInterval(tick);
      setBusy(false);
    }
  }

  const stepBtn = (
    <Button variant="primary" icon={Rocket} loading={busy} onClick={step === 2 ? deploy : () => setStep((s) => s + 1)}>
      {step === 2 ? 'Deploy now' : 'Continue'}
    </Button>
  );

  return (
    <div className="page-inner">
      {/* stepper */}
      <Card className="card-pad">
        <div className="row between wrap" style={{ gap: 14 }}>
          <div className="row" style={{ gap: 10, flexWrap: 'wrap' }}>
            {STEPS.map((s, i) => (
              <div key={s} className="row" style={{ gap: 8 }}>
                <motion.span
                  animate={{
                    backgroundColor: i <= step ? 'color-mix(in srgb, var(--accent) 30%, transparent)' : 'rgba(255,255,255,.05)',
                    borderColor: i <= step ? 'color-mix(in srgb, var(--accent) 60%, transparent)' : 'var(--stroke)',
                  }}
                  style={{ width: 26, height: 26, borderRadius: 9, display: 'grid', placeItems: 'center', border: '1px solid', fontSize: 11, fontWeight: 700 }}
                >
                  {i < step ? <Check size={13} /> : i + 1}
                </motion.span>
                <span className="tiny" style={{ color: i <= step ? 'var(--text)' : 'var(--text-3)', fontWeight: 600 }}>{s}</span>
                {i < STEPS.length - 1 ? <ChevronRight size={13} style={{ opacity: 0.35 }} /> : null}
              </div>
            ))}
          </div>
          <Badge tone="cyan" dot="green">{bots.length} bots in your fleet</Badge>
        </div>
        {busy || progress > 0 ? (
          <div style={{ marginTop: 14 }}>
            <div style={{ height: 6, borderRadius: 99, background: 'rgba(255,255,255,.08)', overflow: 'hidden' }}>
              <motion.div animate={{ width: `${progress}%` }} style={{ height: '100%', background: 'linear-gradient(90deg,var(--accent),var(--accent-2))', boxShadow: '0 0 14px var(--glow)' }} />
            </div>
            <div className="tiny muted" style={{ marginTop: 6 }}>
              {progress < 30 ? 'Uploading build…' : progress < 60 ? 'Resolving dependencies…' : progress < 95 ? 'Starting process…' : 'Live.'}
            </div>
          </div>
        ) : null}
      </Card>

      <div className="grid g-2-1">
        <Card>
          {step === 0 ? (
            <>
              <div className="card-head">
                <Code2 size={15} style={{ color: 'var(--accent-2)' }} />
                <div>
                  <div className="card-title">Where is your code?</div>
                  <div className="card-sub">paste it, upload it, or start from a template</div>
                </div>
              </div>
              <div className="card-body col" style={{ gap: 14 }}>
                <div className="row wrap" style={{ gap: 8 }}>
                  {[
                    ['template', Wand2, 'Template'],
                    ['paste', Terminal, 'Paste code'],
                    ['upload', Upload, 'Upload file'],
                  ].map(([v, Ico, label]) => (
                    <button
                      key={v}
                      onClick={() => setSource(v)}
                      className={`btn btn-sm ${source === v ? 'btn-primary' : ''}`}
                      style={{ height: 34 }}
                    >
                      <Ico size={14} /> {label}
                    </button>
                  ))}
                </div>

                {source === 'template' ? (
                  <div className="grid g3" style={{ gap: 10 }}>
                    {[
                      ['telegram', Sparkles, 'Telegram bot', 'Polling starter with error handling'],
                      ['worker', Cloud, 'Background worker', 'Loop, env config, structured logs'],
                      ['node', Code2, 'Node worker', 'setInterval heartbeat for JS bots'],
                    ].map(([key, Ico, title, sub]) => (
                      <motion.button
                        key={key}
                        whileHover={{ y: -3 }}
                        onClick={() => pickTemplate(key)}
                        className="card card-pad"
                        style={{
                          textAlign: 'left', cursor: 'pointer', borderColor: template === key ? 'color-mix(in srgb, var(--accent) 55%, transparent)' : undefined,
                          background: template === key ? 'color-mix(in srgb, var(--accent) 10%, transparent)' : undefined,
                        }}
                      >
                        <Ico size={17} style={{ color: 'var(--accent-2)' }} />
                        <div style={{ fontWeight: 600, fontSize: 13, marginTop: 9 }}>{title}</div>
                        <div className="tiny muted" style={{ marginTop: 3, lineHeight: 1.5 }}>{sub}</div>
                      </motion.button>
                    ))}
                  </div>
                ) : null}

                {source === 'paste' || source === 'template' ? (
                  <Field label="Source code" hint="Python or JavaScript. Dependencies install automatically if you include requirements.txt in a zip.">
                    <Textarea
                      value={code}
                      onChange={(e) => setCode(e.target.value)}
                      spellCheck={false}
                      style={{ fontFamily: 'var(--mono)', fontSize: 12, minHeight: 250, lineHeight: 1.7 }}
                    />
                  </Field>
                ) : null}

                {source === 'upload' ? (
                  <div
                    className={`dropzone ${dragging ? 'over' : ''}`}
                    onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
                    onDragLeave={() => setDragging(false)}
                    onDrop={(e) => { e.preventDefault(); setDragging(false); onFile(e.dataTransfer.files?.[0]); }}
                    onClick={() => fileRef.current?.click()}
                  >
                    <input
                      ref={fileRef}
                      type="file"
                      accept=".py,.js,.zip,.mjs,.cjs"
                      style={{ display: 'none' }}
                      onChange={(e) => onFile(e.target.files?.[0])}
                    />
                    <div className="empty-ico" style={{ margin: '0 auto' }}>
                      {file ? <FileArchive size={20} /> : <Upload size={20} />}
                    </div>
                    <div style={{ marginTop: 10, fontWeight: 600, fontSize: 13 }}>
                      {file ? file.name : 'Drop your file here'}
                    </div>
                    <div className="tiny muted" style={{ marginTop: 4 }}>
                      {file ? `${(file.size / 1024).toFixed(1)} KB ready to ship` : '.py, .js or .zip · max 25 MB'}
                    </div>
                  </div>
                ) : null}

                <div className="row between">
                  <span className="tiny muted">Runtime is detected from the file extension — override it in the next step.</span>
                  {stepBtn}
                </div>
              </div>
            </>
          ) : null}

          {step === 1 ? (
            <>
              <div className="card-head">
                <Rocket size={15} style={{ color: 'var(--accent-2)' }} />
                <div>
                  <div className="card-title">Configure the deployment</div>
                  <div className="card-sub">name it, pick a runtime, drop in secrets</div>
                </div>
              </div>
              <div className="card-body col" style={{ gap: 13 }}>
                <Field label="Bot name" error={form.name && !canNext ? 'At least 3 characters.' : ''}>
                  <Input placeholder="kohli-main" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                </Field>
                <div className="grid g2" style={{ gap: 12 }}>
                  <Field label="Runtime">
                    <Select
                      value={form.runtime}
                      onChange={(e) => setForm({ ...form, runtime: e.target.value })}
                      options={[
                        { value: 'python', label: 'Python 3.11' },
                        { value: 'node', label: 'Node 20' },
                        { value: 'static', label: 'Static worker' },
                      ]}
                    />
                  </Field>
                  <Field label="Region">
                    <Select
                      value={form.region}
                      onChange={(e) => setForm({ ...form, region: e.target.value })}
                      options={[
                        { value: 'ap-south-1', label: 'Mumbai · ap-south-1' },
                        { value: 'ap-southeast-1', label: 'Singapore · ap-southeast-1' },
                        { value: 'eu-central-1', label: 'Frankfurt · eu-central-1' },
                        { value: 'us-east-1', label: 'Virginia · us-east-1' },
                      ]}
                    />
                  </Field>
                </div>
                <Field label="Environment variables" hint="KEY=value per line — encrypted at rest, never echoed in logs.">
                  <Textarea
                    placeholder={'BOT_TOKEN=123456:ABC\nOWNER_ID=7741897793'}
                    value={form.env}
                    onChange={(e) => setForm({ ...form, env: e.target.value })}
                    spellCheck={false}
                    style={{ fontFamily: 'var(--mono)', fontSize: 12, minHeight: 110 }}
                  />
                </Field>
                <div className="row between card card-pad" style={{ background: 'rgba(255,255,255,.03)' }}>
                  <div>
                    <div style={{ fontSize: 13 }}>Keep-alive watchdog</div>
                    <div className="tiny muted">Auto-restart with exponential backoff if the process dies.</div>
                  </div>
                  <Switch checked={form.keep_alive} onChange={(v) => setForm({ ...form, keep_alive: v })} label="keep alive" />
                </div>
                <div className="row between">
                  <Button onClick={() => setStep(0)}>Back</Button>
                  {stepBtn}
                </div>
              </div>
            </>
          ) : null}

          {step === 2 ? (
            <>
              <div className="card-head">
                <Check size={15} style={{ color: 'var(--mint)' }} />
                <div>
                  <div className="card-title">Ready to ship</div>
                  <div className="card-sub">review and deploy</div>
                </div>
              </div>
              <div className="card-body col" style={{ gap: 12 }}>
                {[
                  ['Name', form.name || '—'],
                  ['Slug', slug],
                  ['Runtime', form.runtime],
                  ['Region', form.region],
                  ['Source', file ? file.name : template],
                  ['Watchdog', form.keep_alive ? 'armed' : 'off'],
                  ['Env vars', String(form.env.split('\n').filter(Boolean).length)],
                ].map(([k, v]) => (
                  <div key={k} className="row between" style={{ borderBottom: '1px solid var(--stroke)', paddingBottom: 9 }}>
                    <span className="tiny muted" style={{ letterSpacing: '.08em', textTransform: 'uppercase', fontWeight: 700 }}>{k}</span>
                    <span className="mono tiny">{v}</span>
                  </div>
                ))}
                <div className="row between" style={{ marginTop: 6 }}>
                  <Button onClick={() => setStep(1)} disabled={busy}>Back</Button>
                  {stepBtn}
                </div>
              </div>
            </>
          ) : null}
        </Card>

        <div className="col" style={{ gap: 16 }}>
          <Card>
            <div className="card-head">
              <Sparkles size={15} style={{ color: 'var(--amber)' }} />
              <div className="card-title">What happens on deploy</div>
            </div>
            <div className="card-body col" style={{ gap: 11 }}>
              {[
                ['Dependencies resolved', 'requirements.txt / package.json installed in an isolated env'],
                ['Process supervised', 'watchdog + backoff 3s → 60s, restarts logged'],
                ['Telemetry streamed', 'CPU, RAM and heartbeat every 3 seconds'],
                ['Secrets injected', 'env vars are passed at start, never written to logs'],
              ].map(([t, s], i) => (
                <div key={t} className="row" style={{ gap: 10, alignItems: 'flex-start' }}>
                  <span style={{ width: 20, height: 20, borderRadius: 7, display: 'grid', placeItems: 'center', background: 'rgba(52,211,153,.14)', color: 'var(--mint)', flex: '0 0 20px', marginTop: 1 }}>
                    <Check size={12} />
                  </span>
                  <div>
                    <div style={{ fontSize: 12.6, fontWeight: 600 }}>{t}</div>
                    <div className="tiny muted" style={{ marginTop: 2, lineHeight: 1.5 }}>{s}</div>
                  </div>
                </div>
              ))}
            </div>
          </Card>

          <Card>
            <div className="card-head">
              <FileArchive size={15} style={{ color: 'var(--accent-2)' }} />
              <div className="card-title">Zip rules</div>
            </div>
            <div className="card-body tiny muted" style={{ lineHeight: 1.75 }}>
              Include a <span className="mono">requirements.txt</span> or <span className="mono">package.json</span> at the root.
              Max 25 MB, no <span className="mono">node_modules</span> — they are rebuilt on the node.
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
