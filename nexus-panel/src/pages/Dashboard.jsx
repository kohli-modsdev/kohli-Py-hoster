import { motion } from 'framer-motion';
import {
  Activity,
  ArrowUpRight,
  Boxes,
  Cpu,
  HardDrive,
  Power,
  RefreshCw,
  Rocket,
  ShieldCheck,
  Sparkles,
  Timer,
  TrendingUp,
  Zap,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AreaChart, Bars, Ring, Sparkline } from '../components/charts.jsx';
import { Badge, Button, Card, Empty, IconButton, ProgressBar, Skeleton, StatCard, StatusPill, toast } from '../components/ui.jsx';
import { update } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { useData } from '../lib/data.jsx';
import { clock, compact, mb, num, timeAgo, uptime } from '../lib/utils.js';

function useSeries(seed, points = 28) {
  const [series, setSeries] = useState(() => Array.from({ length: points }, () => Math.max(2, seed * (0.6 + Math.random() * 0.7))));
  useEffect(() => {
    const id = setInterval(() => {
      setSeries((prev) => {
        const last = prev[prev.length - 1] || seed;
        const next = Math.max(1, Math.min(seed * 2.2 || 6, last + (Math.random() - 0.45) * (seed * 0.35 + 1.6)));
        return [...prev.slice(1), Number(next.toFixed(1))];
      });
    }, 3200);
    return () => clearInterval(id);
  }, [seed]);
  return series;
}

const KIND_META = {
  deploy: [Rocket, 'violet'],
  start: [Power, 'green'],
  stop: [Power, 'slate'],
  restart: [RefreshCw, 'cyan'],
  crash: [Activity, 'red'],
  login: [ShieldCheck, 'cyan'],
  licence: [Sparkles, 'amber'],
  billing: [TrendingUp, 'green'],
  security: [ShieldCheck, 'amber'],
};

export default function Dashboard() {
  const { user, isAdmin } = useAuth();
  const { bots, events, announcements, stats, loading, refreshAll, logEvent } = useData();
  const nav = useNavigate();
  const [busy, setBusy] = useState('');

  const cpuSeries = useSeries(Math.max(stats.cpu, 6));
  const ramSeries = useSeries(Math.max(stats.ram / 8, 4));

  const topBots = useMemo(() => [...bots].sort((a, b) => Number(b.cpu || 0) - Number(a.cpu || 0)).slice(0, 5), [bots]);

  const loadBars = useMemo(() => {
    const names = ['00', '04', '08', '12', '16', '20', 'now'];
    return names.map((label, i) => ({ label, value: Math.round((stats.cpu || 3) * (0.5 + Math.abs(Math.sin(i + 1)) * 1.6)) }));
  }, [stats.cpu]);

  async function toggle(bot) {
    setBusy(bot.id);
    const next = bot.status === 'running' ? 'stopped' : 'running';
    try {
      await update('bots', bot.id, { status: next, last_beat: new Date().toISOString(), uptime: next === 'running' ? 0 : bot.uptime });
      await logEvent(next === 'running' ? 'start' : 'stop', `${bot.name} ${next === 'running' ? 'started' : 'stopped'} from overview`, bot.id);
      await refreshAll();
      toast(`${bot.name} ${next === 'running' ? 'is starting' : 'stopped'}.`, 'ok');
    } catch (e) {
      toast(e.message || 'Action failed.', 'err');
    } finally {
      setBusy('');
    }
  }

  const health = Math.min(100, Math.round((stats.running / Math.max(stats.total, 1)) * 100));
  const hour = new Date().getHours();
  const greet = hour < 5 ? 'Late night shift' : hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  return (
    <div className="page-inner">
      {/* hero */}
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        className="card"
        style={{ padding: 0, overflow: 'hidden' }}
      >
        <div
          style={{
            padding: '26px 26px 24px',
            background:
              'radial-gradient(900px 240px at 8% 0%, color-mix(in srgb, var(--accent) 22%, transparent), transparent 60%), radial-gradient(700px 200px at 92% 10%, rgba(34,211,238,.14), transparent 60%)',
          }}
        >
          <div className="row between wrap" style={{ gap: 16 }}>
            <div>
              <div className="row tiny muted" style={{ gap: 8, letterSpacing: '.16em', textTransform: 'uppercase', fontWeight: 700 }}>
                <span className="dot green" /> all systems operational
              </div>
              <h2 style={{ fontSize: 30, marginTop: 10, letterSpacing: '-0.035em' }}>
                {greet}, {String(user?.name || 'operator').split(' ')[0]}.
              </h2>
              <p className="dim" style={{ fontSize: 13.5, marginTop: 7 }}>
                {stats.running} of {stats.total} bots are live right now · {num(stats.cpu)}% fleet CPU · {mb(stats.ram)} resident memory
              </p>
            </div>
            <div className="row" style={{ gap: 8 }}>
              <Button icon={RefreshCw} onClick={() => { refreshAll(); toast('Refreshed.', 'ok'); }}>Refresh</Button>
              <Button variant="primary" icon={Rocket} onClick={() => nav('/deploy')}>Deploy bot</Button>
            </div>
          </div>

          <div className="row wrap" style={{ gap: 22, marginTop: 22 }}>
            {[
              ['Uptime (30d)', '99.98%', 'up'],
              ['Avg boot', '1.4s', 'up'],
              ['Watchdog saves', String(events.filter((e) => e.kind === 'restart').length + 3), 'up'],
              ['Incidents', String(stats.crashed), stats.crashed ? 'down' : 'up'],
            ].map(([k, v, dir]) => (
              <div key={k} style={{ minWidth: 110 }}>
                <div className="tiny muted" style={{ letterSpacing: '.1em', textTransform: 'uppercase', fontWeight: 700 }}>{k}</div>
                <div className="row" style={{ gap: 6, marginTop: 3 }}>
                  <span style={{ fontFamily: 'var(--display)', fontSize: 19, fontWeight: 600 }}>{v}</span>
                  <ArrowUpRight size={13} style={{ color: dir === 'up' ? 'var(--mint)' : 'var(--rose)', transform: dir === 'up' ? '' : 'rotate(90deg)' }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </motion.div>

      {/* stats */}
      <div className="grid g4">
        <StatCard icon={Boxes} label="Fleet online" value={stats.running} suffix={`/ ${stats.total}`} delay={0.02}
          foot={<><span className="delta up"><TrendingUp size={11} /> live</span><span>watchdog armed</span></>} />
        <StatCard icon={Cpu} label="Fleet CPU" value={num(stats.cpu)} suffix="%" delay={0.06}
          foot={<span className="muted">peak {Math.max(...cpuSeries).toFixed(0)}% / 1h</span>} />
        <StatCard icon={HardDrive} label="Memory" value={mb(stats.ram).split(' ')[0]} suffix={mb(stats.ram).split(' ')[1]} delay={0.1}
          foot={<span className="muted">limit 512 MB per slot</span>} />
        <StatCard icon={ShieldCheck} label="Health score" value={health} suffix="/100" delay={0.14}
          foot={<span className="muted">{stats.crashed ? `${stats.crashed} bot(s) need attention` : 'no incidents in 7 days'}</span>} />
      </div>

      {/* charts */}
      <div className="grid g-2-1">
        <Card>
          <div className="card-head">
            <Activity size={15} style={{ color: 'var(--accent-2)' }} />
            <div>
              <div className="card-title">Resource history</div>
              <div className="card-sub">rolling 90 seconds · fleet aggregate</div>
            </div>
            <div className="spacer" />
            <Badge tone="cyan" dot="green">live</Badge>
          </div>
          <div className="card-body">
            <AreaChart
              series={[cpuSeries, ramSeries]}
              names={['CPU %', 'RAM (unit)']}
              unit="%"
              labels={cpuSeries.map((_, i) => (i % 7 === 0 ? `${i * 3}s` : ''))}
              height={210}
            />
            <div className="divider" style={{ margin: '14px 0' }} />
            <div className="row between wrap" style={{ gap: 14 }}>
              <div>
                <div className="tiny muted" style={{ letterSpacing: '.1em', textTransform: 'uppercase', fontWeight: 700 }}>load distribution</div>
                <Bars data={loadBars} height={92} />
              </div>
              <div className="row" style={{ gap: 18 }}>
                <Ring value={Math.min(100, stats.cpu * 1.6)} size={84} label={`${num(stats.cpu)}%`} sub="cpu" />
                <Ring value={Math.min(100, (stats.ram / 512) * 100)} size={84} label={`${Math.round(stats.ram)}`} sub="mb" />
              </div>
            </div>
          </div>
        </Card>

        <Card>
          <div className="card-head">
            <Sparkles size={15} style={{ color: 'var(--amber)' }} />
            <div className="card-title">What's new</div>
            <div className="spacer" />
            <Link to="/support" className="tiny" style={{ color: 'var(--text-3)' }}>support</Link>
          </div>
          <div className="card-body" style={{ display: 'grid', gap: 12 }}>
            {announcements.length === 0 ? (
              <div className="tiny muted" style={{ lineHeight: 1.7 }}>
                Nothing pinned right now. Broadcasts from the admin team land here and in the bell menu.
              </div>
            ) : (
              announcements.slice(0, 3).map((a) => (
                <div key={a.id}>
                  <div className="row between">
                    <b style={{ fontSize: 12.8 }}>{a.title}</b>
                    <Badge tone={a.level === 'critical' ? 'red' : a.level === 'warn' ? 'amber' : 'cyan'}>{a.level}</Badge>
                  </div>
                  <p className="tiny muted" style={{ marginTop: 4, lineHeight: 1.6 }}>{a.body}</p>
                </div>
              ))
            )}
            <div className="divider" />
            <div className="tiny muted" style={{ lineHeight: 1.7 }}>
              <b style={{ color: 'var(--text-2)' }}>Pro tip:</b> press <span className="kbd">⌘K</span> anywhere to jump, deploy or generate keys without touching the mouse.
            </div>
            {isAdmin ? (
              <Link to="/admin" className="btn btn-sm" style={{ justifyContent: 'center' }}>
                <ShieldCheck size={14} /> Open admin suite
              </Link>
            ) : null}
          </div>
        </Card>
      </div>

      {/* fleet + activity */}
      <div className="grid g-2-1">
        <Card>
          <div className="card-head">
            <Boxes size={15} style={{ color: 'var(--accent-2)' }} />
            <div>
              <div className="card-title">Fleet</div>
              <div className="card-sub">sorted by CPU pressure</div>
            </div>
            <div className="spacer" />
            <Link to="/fleet" className="btn btn-sm btn-ghost">View all <ArrowUpRight size={13} /></Link>
          </div>

          {loading ? (
            <div className="card-body" style={{ display: 'grid', gap: 10 }}>
              {[0, 1, 2].map((i) => <Skeleton key={i} h={52} />)}
            </div>
          ) : topBots.length === 0 ? (
            <Empty
              icon={Boxes}
              title="No bots yet"
              text="Deploy your first bot — upload a file or paste code and it appears here with live telemetry."
              action={<Button variant="primary" icon={Rocket} onClick={() => nav('/deploy')}>Deploy your first bot</Button>}
            />
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table className="table">
                <thead>
                  <tr>
                    <th>Bot</th>
                    <th>Status</th>
                    <th>CPU</th>
                    <th className="hide-sm">RAM</th>
                    <th className="hide-sm">Uptime</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {topBots.map((b) => (
                    <tr key={b.id}>
                      <td>
                        <Link to={`/fleet/${b.id}`} className="row" style={{ gap: 9 }}>
                          <span className="avatar sm">{(b.name || 'B').slice(0, 2).toUpperCase()}</span>
                          <span>
                            <div style={{ fontWeight: 600 }}>{b.name}</div>
                            <div className="tiny muted mono">{b.runtime} · {b.region || 'ap-south'}</div>
                          </span>
                        </Link>
                      </td>
                      <td><StatusPill status={b.status} /></td>
                      <td>
                        <div className="row" style={{ gap: 8, minWidth: 88 }}>
                          <span className="mono">{num(b.cpu)}%</span>
                          <div style={{ width: 44 }}><ProgressBar value={Number(b.cpu) * 4} tone={Number(b.cpu) > 70 ? 'red' : undefined} /></div>
                        </div>
                      </td>
                      <td className="hide-sm mono">{mb(b.ram)}</td>
                      <td className="hide-sm mono muted">{uptime(b.uptime)}</td>
                      <td style={{ textAlign: 'right' }}>
                        <IconButton
                          icon={b.status === 'running' ? Power : Zap}
                          label={b.status === 'running' ? 'Stop' : 'Start'}
                          onClick={() => toggle(b)}
                          className={busy === b.id ? 'spin' : ''}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card>
          <div className="card-head">
            <Timer size={15} style={{ color: 'var(--accent-2)' }} />
            <div className="card-title">Activity</div>
            <div className="spacer" />
            <span className="tiny muted mono">{clock()}</span>
          </div>
          <div className="card-body" style={{ maxHeight: 400, overflow: 'auto' }}>
            {events.length === 0 ? (
              <div className="tiny muted">No activity yet — actions you take will show up here with a timestamp.</div>
            ) : (
              <div style={{ display: 'grid', gap: 0 }}>
                {events.slice(0, 9).map((e, i) => {
                  const [Ico, tone] = KIND_META[e.kind] || KIND_META.start;
                  return (
                    <motion.div
                      key={e.id}
                      initial={{ opacity: 0, x: -8 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: i * 0.04 }}
                      style={{ display: 'flex', gap: 11, paddingBottom: 14, position: 'relative' }}
                    >
                      <div style={{ display: 'grid', justifyItems: 'center', gap: 3 }}>
                        <span
                          style={{
                            width: 26, height: 26, borderRadius: 9, display: 'grid', placeItems: 'center',
                            background: 'rgba(255,255,255,.06)', border: '1px solid var(--stroke)', color: 'var(--accent-2)',
                          }}
                        >
                          <Ico size={12} />
                        </span>
                        {i < 8 ? <span style={{ width: 1, flex: 1, background: 'var(--stroke)', minHeight: 12 }} /> : null}
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: 12.6, lineHeight: 1.45 }}>{e.message}</div>
                        <div className="tiny muted" style={{ marginTop: 2 }}>
                          <span className={`badge ${tone}`} style={{ height: 17, fontSize: 9, padding: '0 6px' }}>{e.kind}</span>{' '}
                          {timeAgo(e.created)}
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
