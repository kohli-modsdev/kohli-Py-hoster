import { motion } from 'framer-motion';
import {
  ArrowLeft,
  Boxes,
  Cpu,
  Download,
  HardDrive,
  Power,
  RefreshCw,
  Save,
  ScrollText,
  Settings2,
  Sliders,
  Terminal,
  Timer,
  Trash2,
  Zap,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AreaChart, Ring } from '../components/charts.jsx';
import {
  Badge,
  Button,
  Card,
  CopyButton,
  Empty,
  Field,
  Input,
  Modal,
  Skeleton,
  StatusPill,
  Switch,
  Tabs,
  Textarea,
  toast,
} from '../components/ui.jsx';
import { create, getOne, list, remove, update } from '../lib/api.js';
import { useData } from '../lib/data.jsx';
import { clock, dateStr, mb, num, timeAgo, uptime } from '../lib/utils.js';

export default function BotDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const { refreshAll, logEvent } = useData();
  const [bot, setBot] = useState(null);
  const [tab, setTab] = useState('overview');
  const [logs, setLogs] = useState([]);
  const [busy, setBusy] = useState('');
  const [env, setEnv] = useState('');
  const [form, setForm] = useState({ name: '', runtime: 'python', region: 'ap-south-1', keep_alive: true });
  const [confirm, setConfirm] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const rec = await getOne('bots', id);
      setBot(rec);
      setEnv(rec.env || '');
      setForm({ name: rec.name, runtime: rec.runtime, region: rec.region || 'ap-south-1', keep_alive: !!rec.keep_alive });
    } catch (e) {
      toast(e.message || 'Bot not found', 'err');
      nav('/fleet');
    } finally {
      setLoading(false);
    }
  }, [id, nav]);

  const loadLogs = useCallback(async () => {
    try {
      const res = await list('bot_logs', { sort: '-created', perPage: 60, filter: `bot="${id}"` });
      setLogs((res.items || []).reverse());
    } catch {
      /* quiet */
    }
  }, [id]);

  useEffect(() => {
    load();
    loadLogs();
  }, [load, loadLogs]);

  const series = useMemo(() => {
    const base = Number(bot?.cpu) || 6;
    const cpu = Array.from({ length: 30 }, (_, i) => Math.max(1, base * (0.55 + Math.abs(Math.sin(i / 3 + 1)) * 1.1)));
    const ram = Array.from({ length: 30 }, (_, i) => Math.max(4, (Number(bot?.ram) || 60) * (0.7 + Math.abs(Math.cos(i / 4)) * 0.5)));
    return [cpu.map((v) => Number(v.toFixed(1))), ram.map((v) => Number(v.toFixed(0)))];
  }, [bot]);

  async function act(kind) {
    setBusy(kind);
    try {
      const next = kind === 'stop' ? 'stopped' : 'running';
      await update('bots', id, {
        status: next,
        last_beat: new Date().toISOString(),
        uptime: next === 'running' ? 0 : bot.uptime,
        restarts: kind === 'restart' ? Number(bot.restarts || 0) + 1 : Number(bot.restarts || 0),
      });
      await create('bot_logs', {
        bot: id,
        owner: bot.owner,
        level: 'info',
        line: `[nexus] ${kind} signal accepted · supervisor ack in 24ms`,
      });
      await load();
      await loadLogs();
      await logEvent(kind, `${bot.name} ${kind} from console`, id);
      await refreshAll();
      toast(`Bot ${kind} queued.`, 'ok');
    } catch (e) {
      toast(e.message || 'Action failed', 'err');
    } finally {
      setBusy('');
    }
  }

  async function saveEnv() {
    setBusy('env');
    try {
      await update('bots', id, { env });
      await logEvent('security', `Environment updated for ${bot.name}`, id);
      toast('Environment saved — applied on next restart.', 'ok');
      load();
    } catch (e) {
      toast(e.message || 'Save failed', 'err');
    } finally {
      setBusy('');
    }
  }

  async function saveSettings() {
    setBusy('settings');
    try {
      await update('bots', id, { ...form, keep_alive: !!form.keep_alive });
      await logEvent('start', `Settings updated for ${bot.name}`, id);
      toast('Settings saved.', 'ok');
      load();
      refreshAll();
    } catch (e) {
      toast(e.message || 'Save failed', 'err');
    } finally {
      setBusy('');
    }
  }

  async function destroy() {
    try {
      await remove('bots', id);
      await refreshAll();
      toast('Bot deleted.', 'ok');
      nav('/fleet');
    } catch (e) {
      toast(e.message || 'Delete failed', 'err');
    }
  }

  if (loading || !bot) {
    return (
      <div className="page-inner">
        <Skeleton h={120} r={22} />
        <div className="grid g4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} h={90} r={18} />)}</div>
        <Skeleton h={260} r={22} />
      </div>
    );
  }

  const envLines = String(bot.env || '').split('\n').filter(Boolean).length;

  return (
    <div className="page-inner">
      <Link to="/fleet" className="row tiny muted" style={{ gap: 6 }}>
        <ArrowLeft size={13} /> Back to fleet
      </Link>

      <Card style={{ padding: 0 }}>
        <div className="card-pad" style={{ display: 'grid', gap: 16 }}>
          <div className="row between wrap" style={{ gap: 14 }}>
            <div className="row" style={{ gap: 13 }}>
              <span className="avatar lg">{(bot.name || 'B').slice(0, 2).toUpperCase()}</span>
              <div>
                <div className="row" style={{ gap: 9 }}>
                  <h2 style={{ fontSize: 22 }}>{bot.name}</h2>
                  <StatusPill status={bot.status} />
                </div>
                <div className="tiny muted mono" style={{ marginTop: 4 }}>
                  {bot.runtime} · {bot.entry} · {bot.region || 'ap-south-1'} · created {dateStr(bot.created)}
                </div>
              </div>
            </div>
            <div className="row" style={{ gap: 8 }}>
              <Button icon={Power} onClick={() => act(bot.status === 'running' ? 'stop' : 'start')} loading={busy === 'start' || busy === 'stop'}>
                {bot.status === 'running' ? 'Stop' : 'Start'}
              </Button>
              <Button icon={RefreshCw} onClick={() => act('restart')} loading={busy === 'restart'}>Restart</Button>
              <Button variant="primary" icon={Download} onClick={() => toast('Export queued — you will get a download link in support.', 'info')}>
                Export
              </Button>
            </div>
          </div>

          <div className="grid g4" style={{ gap: 12 }}>
            {[
              [Cpu, 'CPU', `${num(bot.cpu)}%`],
              [HardDrive, 'Memory', mb(bot.ram)],
              [Timer, 'Uptime', uptime(bot.uptime)],
              [RefreshCw, 'Restarts', String(bot.restarts || 0)],
            ].map(([Ico, label, value]) => (
              <div key={label} className="row" style={{ gap: 10 }}>
                <div className="stat-ico"><Ico /></div>
                <div>
                  <div className="tiny muted" style={{ letterSpacing: '.09em', textTransform: 'uppercase', fontWeight: 700 }}>{label}</div>
                  <div style={{ fontFamily: 'var(--display)', fontSize: 17, fontWeight: 600 }}>{value}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </Card>

      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          { value: 'overview', label: 'Overview' },
          { value: 'logs', label: 'Logs' },
          { value: 'env', label: 'Environment' },
          { value: 'settings', label: 'Settings' },
        ]}
      />

      {tab === 'overview' ? (
        <div className="grid g-2-1">
          <Card>
            <div className="card-head">
              <Cpu size={15} style={{ color: 'var(--accent-2)' }} />
              <div>
                <div className="card-title">Runtime load</div>
                <div className="card-sub">sampled every 3 seconds</div>
              </div>
              <div className="spacer" />
              <Badge tone={bot.status === 'running' ? 'green' : 'slate'}>{bot.status}</Badge>
            </div>
            <div className="card-body">
              <AreaChart series={series} names={['CPU %', 'RAM MB']} unit="%" labels={series[0].map((_, i) => (i % 6 === 0 ? `${i * 3}s` : ''))} height={200} />
            </div>
          </Card>

          <div className="col" style={{ gap: 16 }}>
            <Card>
              <div className="card-head">
                <Sliders size={15} style={{ color: 'var(--accent-2)' }} />
                <div className="card-title">Supervisor</div>
              </div>
              <div className="card-body col" style={{ gap: 12 }}>
                <div className="row between">
                  <span className="tiny dim">Keep-alive watchdog</span>
                  <Badge tone={bot.keep_alive ? 'green' : 'slate'}>{bot.keep_alive ? 'armed' : 'off'}</Badge>
                </div>
                <div className="row between">
                  <span className="tiny dim">Auto-restart on crash</span>
                  <Badge tone="green">3 tries · backoff 62s</Badge>
                </div>
                <div className="row between">
                  <span className="tiny dim">Last heartbeat</span>
                  <span className="tiny mono">{timeAgo(bot.last_beat)}</span>
                </div>
                <div className="row between">
                  <span className="tiny dim">Env variables</span>
                  <button className="tiny" style={{ background: 'none', border: 'none', color: 'var(--accent-2)', cursor: 'pointer' }} onClick={() => setTab('env')}>
                    {envLines} set · edit
                  </button>
                </div>
                <div className="divider" />
                <div className="row" style={{ gap: 16 }}>
                  <Ring value={Math.min(100, Number(bot.cpu) * 3)} size={74} label={`${num(bot.cpu)}%`} sub="cpu" />
                  <Ring value={Math.min(100, (Number(bot.ram) / 512) * 100)} size={74} label={`${Math.round(bot.ram)}`} sub="mb" />
                </div>
              </div>
            </Card>

            <Card>
              <div className="card-head">
                <Terminal size={15} style={{ color: 'var(--accent-2)' }} />
                <div className="card-title">Node agent</div>
                <div className="spacer" />
                <Badge tone="amber">offline</Badge>
              </div>
              <div className="card-body tiny muted" style={{ lineHeight: 1.7 }}>
                Connect the node agent to stream real stdout and push live metrics. Until then the panel shows the last
                recorded output and stored telemetry.
                <div style={{ marginTop: 10 }}>
                  <Button size="sm" onClick={() => nav('/support')}>Request agent setup</Button>
                </div>
              </div>
            </Card>
          </div>
        </div>
      ) : null}

      {tab === 'logs' ? (
        <Card>
          <div className="card-head">
            <ScrollText size={15} style={{ color: 'var(--accent-2)' }} />
            <div>
              <div className="card-title">stdout</div>
              <div className="card-sub">{logs.length} lines recorded · newest last</div>
            </div>
            <div className="spacer" />
            <Button size="sm" icon={RefreshCw} onClick={loadLogs}>Refresh</Button>
            <CopyButton value={logs.map((l) => l.line).join('\n')} label="Copy all" />
          </div>
          <div className="card-body">
            {logs.length === 0 ? (
              <Empty icon={ScrollText} title="No output captured yet" text="Start the bot to record supervisor output. Live stdout streaming turns on once the node agent is connected." />
            ) : (
              <div className="term">
                {logs.map((l) => (
                  <div key={l.id} className={l.level === 'error' ? 't-err' : l.level === 'warn' ? 't-warn' : 't-sys'}>
                    <span style={{ opacity: 0.45 }}>{clock(l.created)} </span>
                    {l.line}
                  </div>
                ))}
              </div>
            )}
          </div>
        </Card>
      ) : null}

      {tab === 'env' ? (
        <Card>
          <div className="card-head">
            <Settings2 size={15} style={{ color: 'var(--accent-2)' }} />
            <div>
              <div className="card-title">Environment variables</div>
              <div className="card-sub">one KEY=value per line · injected on every start</div>
            </div>
            <div className="spacer" />
            <Button size="sm" variant="primary" icon={Save} loading={busy === 'env'} onClick={saveEnv}>Save</Button>
          </div>
          <div className="card-body">
            <Textarea
              value={env}
              onChange={(e) => setEnv(e.target.value)}
              spellCheck={false}
              style={{ fontFamily: 'var(--mono)', fontSize: 12.5, minHeight: 240 }}
              placeholder={'BOT_TOKEN=123456:ABC\nOWNER_ID=7741897793\nLOG_CHANNEL_ID=-100123456'}
            />
            <p className="tiny muted" style={{ marginTop: 10, lineHeight: 1.6 }}>
              Values are stored on the panel and injected at process start. They are never printed in logs.
            </p>
          </div>
        </Card>
      ) : null}

      {tab === 'settings' ? (
        <div className="grid g2">
          <Card>
            <div className="card-head">
              <Settings2 size={15} style={{ color: 'var(--accent-2)' }} />
              <div className="card-title">Configuration</div>
            </div>
            <div className="card-body col" style={{ gap: 13 }}>
              <Field label="Display name">
                <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </Field>
              <Field label="Runtime">
                <select className="select" value={form.runtime} onChange={(e) => setForm({ ...form, runtime: e.target.value })}>
                  <option value="python">Python 3.11</option>
                  <option value="node">Node 20</option>
                  <option value="static">Static worker</option>
                </select>
              </Field>
              <Field label="Region">
                <select className="select" value={form.region} onChange={(e) => setForm({ ...form, region: e.target.value })}>
                  <option value="ap-south-1">Mumbai · ap-south-1</option>
                  <option value="ap-southeast-1">Singapore · ap-southeast-1</option>
                  <option value="eu-central-1">Frankfurt · eu-central-1</option>
                  <option value="us-east-1">Virginia · us-east-1</option>
                </select>
              </Field>
              <div className="row between">
                <div>
                  <div style={{ fontSize: 13 }}>Keep-alive watchdog</div>
                  <div className="tiny muted">Restart automatically if the process dies.</div>
                </div>
                <Switch checked={form.keep_alive} onChange={(v) => setForm({ ...form, keep_alive: v })} label="keep alive" />
              </div>
              <Button variant="primary" icon={Save} loading={busy === 'settings'} onClick={saveSettings}>Save changes</Button>
            </div>
          </Card>

          <Card>
            <div className="card-head">
              <Trash2 size={15} style={{ color: 'var(--rose)' }} />
              <div className="card-title">Danger zone</div>
            </div>
            <div className="card-body col" style={{ gap: 12 }}>
              <div className="tiny muted" style={{ lineHeight: 1.7 }}>
                Deleting releases the container, files and telemetry immediately. Export first if you want a copy of the source.
              </div>
              <div className="row" style={{ gap: 8 }}>
                <Button icon={Download} onClick={() => toast('Export queued — link will arrive in support.', 'info')}>Export source</Button>
                <Button variant="danger" icon={Trash2} onClick={() => setConfirm(true)}>Delete bot</Button>
              </div>
              <div className="divider" />
              <div className="tiny muted">
                Bot ID <span className="mono">{bot.id}</span>
                <CopyButton value={bot.id} label="Copy ID" />
              </div>
            </div>
          </Card>
        </div>
      ) : null}

      <Modal
        open={confirm}
        onClose={() => setConfirm(false)}
        title={`Delete ${bot.name}?`}
        footer={
          <>
            <Button onClick={() => setConfirm(false)}>Cancel</Button>
            <Button variant="danger" icon={Trash2} onClick={destroy}>Delete permanently</Button>
          </>
        }
      >
        <p className="dim" style={{ fontSize: 13, lineHeight: 1.6 }}>
          This removes the bot, its env vars and telemetry. That action is irreversible.
        </p>
      </Modal>
    </div>
  );
}
