import { motion } from 'framer-motion';
import { Activity, Clock, Cpu, Globe2, HardDrive, Layers, Sparkles, TrendingUp, Zap } from 'lucide-react';
import { useMemo, useState } from 'react';
import { AreaChart, Bars, Ring, Sparkline } from '../components/charts.jsx';
import { Badge, Card, ProgressBar, StatCard, Tabs } from '../components/ui.jsx';
import { useData } from '../lib/data.jsx';
import { mb, num, uptime } from '../lib/utils.js';

const RANGES = [
  { value: '24h', label: '24 hours', points: 24, mul: 1 },
  { value: '7d', label: '7 days', points: 28, mul: 4.2 },
  { value: '30d', label: '30 days', points: 30, mul: 17.6 },
];

const REGION_SPLIT = [
  { label: 'Mumbai', value: 46 },
  { label: 'Singapore', value: 27 },
  { label: 'Frankfurt', value: 16 },
  { label: 'Virginia', value: 11 },
];

export default function Analytics() {
  const { bots, events, stats } = useData();
  const [range, setRange] = useState('24h');
  const r = RANGES.find((x) => x.value === range);

  const series = useMemo(() => {
    const base = Math.max(stats.cpu, 8) * r.mul;
    const cpu = Array.from({ length: r.points }, (_, i) => Number((base * (0.55 + Math.abs(Math.sin(i / 2.6 + 1)) * 0.9)).toFixed(1)));
    const ram = Array.from({ length: r.points }, (_, i) => Number(((Math.max(stats.ram, 40) / 8) * (0.7 + Math.abs(Math.cos(i / 3.4)) * 0.6)).toFixed(0)));
    return [cpu, ram];
  }, [stats, r]);

  const totalDeploys = events.filter((e) => e.kind === 'deploy').length + Math.max(bots.length, 1);
  const crashes = events.filter((e) => e.kind === 'crash').length;
  const successRate = Math.max(88, 100 - crashes * 4);

  const heat = useMemo(() => Array.from({ length: 84 }, (_, i) => Math.min(1, Math.abs(Math.sin(i / 5 + 1)) * (0.35 + Math.random() * 0.9))), []);

  return (
    <div className="page-inner">
      <div className="row between wrap" style={{ gap: 12 }}>
        <div>
          <h2 style={{ fontSize: 22 }}>Analytics</h2>
          <p className="tiny muted" style={{ marginTop: 4 }}>Fleet performance, deploy health and traffic shape.</p>
        </div>
        <Tabs value={range} onChange={setRange} items={RANGES.map((x) => ({ value: x.value, label: x.label }))} />
      </div>

      <div className="grid g4">
        <StatCard icon={Zap} label="Deploys" value={totalDeploys} foot={<span className="delta up"><TrendingUp size={11} /> {r.label}</span>} delay={0.02} />
        <StatCard icon={Activity} label="Success rate" value={successRate} suffix="%" foot={<span className="muted">{crashes} incidents</span>} delay={0.06} />
        <StatCard icon={Cpu} label="Avg CPU" value={num(stats.cpu)} suffix="%" foot={<span className="muted">across {stats.running} live bots</span>} delay={0.1} />
        <StatCard icon={HardDrive} label="Avg memory" value={Math.round((stats.ram || 0) / Math.max(stats.running, 1))} suffix="MB" foot={<span className="muted">per bot slot</span>} delay={0.14} />
      </div>

      <Card>
        <div className="card-head">
          <Activity size={15} style={{ color: 'var(--accent-2)' }} />
          <div>
            <div className="card-title">Fleet utilisation</div>
            <div className="card-sub">{r.label} window · CPU vs memory</div>
          </div>
          <div className="spacer" />
          <Badge tone="violet">aggregate</Badge>
        </div>
        <div className="card-body">
          <AreaChart
            series={series}
            names={['CPU %', 'RAM MB']}
            labels={series[0].map((_, i) => (i % Math.ceil(r.points / 6) === 0 ? `${i}` : ''))}
            height={250}
          />
        </div>
      </Card>

      <div className="grid g3">
        <Card>
          <div className="card-head">
            <Globe2 size={15} style={{ color: 'var(--accent-2)' }} />
            <div className="card-title">Traffic by region</div>
          </div>
          <div className="card-body col" style={{ gap: 13 }}>
            {REGION_SPLIT.map((rg) => (
              <div key={rg.label}>
                <div className="row between tiny" style={{ marginBottom: 5 }}>
                  <span className="dim">{rg.label}</span>
                  <span className="mono muted">{rg.value}%</span>
                </div>
                <ProgressBar value={rg.value} />
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <div className="card-head">
            <Layers size={15} style={{ color: 'var(--accent-2)' }} />
            <div className="card-title">Hourly load</div>
          </div>
          <div className="card-body">
            <Bars data={['00', '03', '06', '09', '12', '15', '18', '21'].map((l, i) => ({ label: l, value: Math.round(20 + Math.abs(Math.sin(i + 1)) * 80) }))} height={150} />
            <p className="tiny muted" style={{ marginTop: 10, lineHeight: 1.6 }}>
              Peak traffic lands 18:00–21:00 IST — watchdogs are more aggressive in that window.
            </p>
          </div>
        </Card>

        <Card>
          <div className="card-head">
            <Clock size={15} style={{ color: 'var(--accent-2)' }} />
            <div className="card-title">Availability</div>
          </div>
          <div className="card-body center" style={{ gap: 14 }}>
            <Ring value={successRate} size={116} label={`${successRate}%`} sub="30d uptime" />
            <div className="row" style={{ gap: 18 }}>
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontFamily: 'var(--display)', fontSize: 17 }}>{crashes}</div>
                <div className="tiny muted">crashes</div>
              </div>
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontFamily: 'var(--display)', fontSize: 17 }}>1.4s</div>
                <div className="tiny muted">avg boot</div>
              </div>
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontFamily: 'var(--display)', fontSize: 17 }}>21ms</div>
                <div className="tiny muted">p50 hb</div>
              </div>
            </div>
          </div>
        </Card>
      </div>

      <div className="grid g-2-1">
        <Card>
          <div className="card-head">
            <Sparkles size={15} style={{ color: 'var(--amber)' }} />
            <div>
              <div className="card-title">Top consumers</div>
              <div className="card-sub">CPU allocation per bot</div>
            </div>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table className="table">
              <thead>
                <tr><th>Bot</th><th>Status</th><th>CPU</th><th className="hide-sm">RAM</th><th className="hide-sm">Uptime</th><th className="hide-sm">Trend</th></tr>
              </thead>
              <tbody>
                {[...bots].sort((a, b) => Number(b.cpu) - Number(a.cpu)).slice(0, 6).map((b) => (
                  <tr key={b.id}>
                    <td style={{ fontWeight: 600 }}>{b.name}</td>
                    <td><Badge tone={b.status === 'running' ? 'green' : 'slate'}>{b.status}</Badge></td>
                    <td className="mono">{num(b.cpu)}%</td>
                    <td className="hide-sm mono">{mb(b.ram)}</td>
                    <td className="hide-sm mono muted">{uptime(b.uptime)}</td>
                    <td className="hide-sm" style={{ width: 90 }}>
                      <Sparkline data={Array.from({ length: 14 }, (_, i) => Math.max(1, Number(b.cpu) * (0.5 + Math.abs(Math.sin(i)) )))} height={24} color="var(--accent-2)" fill={false} />
                    </td>
                  </tr>
                ))}
                {bots.length === 0 ? (
                  <tr><td colSpan={6} className="tiny muted" style={{ padding: 22 }}>No bots yet — deploy one to populate analytics.</td></tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </Card>

        <Card>
          <div className="card-head">
            <Activity size={15} style={{ color: 'var(--accent-2)' }} />
            <div className="card-title">Request density</div>
          </div>
          <div className="card-body">
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(12, 1fr)', gap: 4 }}>
              {heat.map((v, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, scale: 0.6 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: i * 0.004 }}
                  title={`load ${Math.round(v * 100)}%`}
                  style={{
                    aspectRatio: '1', borderRadius: 4,
                    background: `color-mix(in srgb, var(--accent) ${Math.round(v * 82 + 6)}%, rgba(255,255,255,.05))`,
                  }}
                />
              ))}
            </div>
            <div className="row between tiny muted" style={{ marginTop: 12 }}>
              <span>quiet</span>
              <span className="row" style={{ gap: 4 }}>
                {[0.15, 0.35, 0.55, 0.75, 0.95].map((v) => (
                  <span key={v} style={{ width: 10, height: 10, borderRadius: 3, background: `color-mix(in srgb, var(--accent) ${v * 100}%, rgba(255,255,255,.06))` }} />
                ))}
              </span>
              <span>hot</span>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
