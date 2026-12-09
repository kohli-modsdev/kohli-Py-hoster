import { motion } from 'framer-motion';
import {
  Boxes,
  Cpu,
  Filter,
  Grid2x2,
  List,
  MoreHorizontal,
  Power,
  RefreshCw,
  Rocket,
  Search,
  Timer,
  Trash2,
  Zap,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Sparkline } from '../components/charts.jsx';
import {
  Badge,
  Button,
  Card,
  Empty,
  IconButton,
  Input,
  Modal,
  ProgressBar,
  Skeleton,
  StatusPill,
  Tabs,
  toast,
} from '../components/ui.jsx';
import { remove, update } from '../lib/api.js';
import { useData } from '../lib/data.jsx';
import { mb, num, timeAgo, uptime } from '../lib/utils.js';

const FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'running', label: 'Live' },
  { value: 'stopped', label: 'Idle' },
  { value: 'crashed', label: 'Crashed' },
];

function BotCard({ bot, onToggle, onDelete, busy }) {
  const spark = useMemo(() => Array.from({ length: 22 }, (_, i) => Math.max(1, (Number(bot.cpu) || 3) * (0.5 + Math.abs(Math.sin(i / 2.4 + bot.name.length))))), [bot]);
  return (
    <motion.div layout initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.97 }}>
      <Card className="card" style={{ height: '100%' }}>
        <div className="card-pad" style={{ display: 'grid', gap: 12 }}>
          <div className="row between">
            <Link to={`/fleet/${bot.id}`} className="row" style={{ gap: 10, minWidth: 0 }}>
              <span className="avatar">{(bot.name || 'B').slice(0, 2).toUpperCase()}</span>
              <span style={{ minWidth: 0 }}>
                <div className="truncate" style={{ fontWeight: 600, fontSize: 13.5 }}>{bot.name}</div>
                <div className="tiny muted mono truncate">{bot.runtime} · {bot.region || 'ap-south-1'}</div>
              </span>
            </Link>
            <StatusPill status={bot.status} />
          </div>

          <div style={{ margin: '0 -6px' }}>
            <Sparkline data={spark} height={40} color={bot.status === 'running' ? 'var(--mint)' : 'var(--text-3)'} />
          </div>

          <div className="row between tiny muted mono">
            <span className="row" style={{ gap: 5 }}><Cpu size={11} /> {num(bot.cpu)}%</span>
            <span className="row" style={{ gap: 5 }}><Boxes size={11} /> {mb(bot.ram)}</span>
            <span className="row" style={{ gap: 5 }}><Timer size={11} /> {uptime(bot.uptime)}</span>
          </div>

          <div className="row" style={{ gap: 6 }}>
            <Button size="sm" variant={bot.status === 'running' ? 'default' : 'primary'} icon={bot.status === 'running' ? Power : Zap}
              loading={busy === bot.id} onClick={() => onToggle(bot)} style={{ flex: 1 }}>
              {bot.status === 'running' ? 'Stop' : 'Start'}
            </Button>
            <Button size="sm" icon={RefreshCw} onClick={() => onToggle(bot, true)}>Restart</Button>
            <IconButton icon={Trash2} label="Delete" onClick={() => onDelete(bot)} />
          </div>
        </div>
      </Card>
    </motion.div>
  );
}

export default function Fleet() {
  const { bots, loading, refreshAll, logEvent } = useData();
  const nav = useNavigate();
  const [filter, setFilter] = useState('all');
  const [view, setView] = useState('grid');
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState('');
  const [confirm, setConfirm] = useState(null);

  const filtered = useMemo(
    () =>
      bots.filter((b) => {
        const okFilter = filter === 'all' || b.status === filter;
        const okQ = !q.trim() || (b.name || '').toLowerCase().includes(q.trim().toLowerCase());
        return okFilter && okQ;
      }),
    [bots, filter, q],
  );

  async function toggle(bot, forceRestart) {
    setBusy(bot.id);
    const next = bot.status === 'running' && !forceRestart ? 'stopped' : 'running';
    try {
      await update('bots', bot.id, {
        status: next,
        last_beat: new Date().toISOString(),
        restarts: forceRestart ? Number(bot.restarts || 0) + 1 : Number(bot.restarts || 0),
        uptime: next === 'running' ? 0 : bot.uptime,
      });
      await logEvent(forceRestart ? 'restart' : next === 'running' ? 'start' : 'stop',
        `${bot.name} ${forceRestart ? 'restarted' : next === 'running' ? 'started' : 'stopped'}`, bot.id);
      await refreshAll();
      toast(`${bot.name} ${forceRestart ? 'restarting' : next === 'running' ? 'starting' : 'stopped'}`, 'ok');
    } catch (e) {
      toast(e.message || 'Action failed', 'err');
    } finally {
      setBusy('');
    }
  }

  async function destroy() {
    if (!confirm) return;
    try {
      await remove('bots', confirm.id);
      await logEvent('stop', `${confirm.name} deleted`, null);
      await refreshAll();
      toast('Bot deleted.', 'ok');
    } catch (e) {
      toast(e.message || 'Delete failed', 'err');
    } finally {
      setConfirm(null);
    }
  }

  return (
    <div className="page-inner">
      <div className="row between wrap" style={{ gap: 12 }}>
        <div className="row wrap" style={{ gap: 10 }}>
          <Tabs value={filter} onChange={setFilter} items={FILTERS} />
          <div style={{ position: 'relative' }}>
            <Search size={14} style={{ position: 'absolute', left: 11, top: 12, color: 'var(--text-3)' }} />
            <Input placeholder="Search fleet…" value={q} onChange={(e) => setQ(e.target.value)} style={{ paddingLeft: 33, width: 220, height: 36 }} />
          </div>
        </div>
        <div className="row" style={{ gap: 8 }}>
          <Tabs value={view} onChange={setView} items={[{ value: 'grid', label: 'Grid' }, { value: 'list', label: 'List' }]} />
          <Button variant="primary" icon={Rocket} onClick={() => nav('/deploy')}>Deploy</Button>
        </div>
      </div>

      {loading ? (
        <div className="grid g3">{[0, 1, 2].map((i) => <Skeleton key={i} h={210} r={22} />)}</div>
      ) : filtered.length === 0 ? (
        <Card>
          <Empty
            icon={Boxes}
            title={bots.length ? 'Nothing matches that filter' : 'Your fleet is empty'}
            text={bots.length ? 'Try a different status or clear the search.' : 'Upload a bot or paste code — it boots in seconds with live telemetry and a watchdog.'}
            action={<Button variant="primary" icon={Rocket} onClick={() => nav('/deploy')}>Deploy a bot</Button>}
          />
        </Card>
      ) : view === 'grid' ? (
        <div className="grid g3">
          {filtered.map((b) => (
            <BotCard key={b.id} bot={b} onToggle={toggle} onDelete={setConfirm} busy={busy} />
          ))}
        </div>
      ) : (
        <Card>
          <div style={{ overflowX: 'auto' }}>
            <table className="table">
              <thead>
                <tr>
                  <th>Bot</th><th>Status</th><th>CPU</th><th>RAM</th>
                  <th className="hide-sm">Uptime</th><th className="hide-sm">Restarts</th><th className="hide-sm">Last beat</th><th />
                </tr>
              </thead>
              <tbody>
                {filtered.map((b) => (
                  <tr key={b.id}>
                    <td>
                      <Link to={`/fleet/${b.id}`} className="row" style={{ gap: 9 }}>
                        <span className="avatar sm">{(b.name || 'B').slice(0, 2).toUpperCase()}</span>
                        <span>
                          <div style={{ fontWeight: 600 }}>{b.name}</div>
                          <div className="tiny muted mono">{b.runtime} · {b.entry}</div>
                        </span>
                      </Link>
                    </td>
                    <td><StatusPill status={b.status} /></td>
                    <td>
                      <div className="row" style={{ gap: 7 }}>
                        <span className="mono">{num(b.cpu)}%</span>
                        <div style={{ width: 40 }}><ProgressBar value={Number(b.cpu) * 4} /></div>
                      </div>
                    </td>
                    <td className="mono">{mb(b.ram)}</td>
                    <td className="hide-sm mono muted">{uptime(b.uptime)}</td>
                    <td className="hide-sm mono muted">{b.restarts || 0}</td>
                    <td className="hide-sm tiny muted">{timeAgo(b.last_beat)}</td>
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <Button size="xs" icon={b.status === 'running' ? Power : Zap} onClick={() => toggle(b)} style={{ marginRight: 4 }}>
                        {b.status === 'running' ? 'Stop' : 'Start'}
                      </Button>
                      <IconButton icon={Trash2} label="Delete" onClick={() => setConfirm(b)} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Modal
        open={!!confirm}
        onClose={() => setConfirm(null)}
        title={`Delete ${confirm?.name || ''}?`}
        footer={
          <>
            <Button onClick={() => setConfirm(null)}>Keep it</Button>
            <Button variant="danger" icon={Trash2} onClick={destroy}>Delete permanently</Button>
          </>
        }
      >
        <p className="dim" style={{ fontSize: 13, lineHeight: 1.6 }}>
          This removes the bot record, its environment variables and telemetry from the panel. The container and its files are
          released immediately. This cannot be undone.
        </p>
      </Modal>
    </div>
  );
}
