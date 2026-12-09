import { motion } from 'framer-motion';
import { useId, useMemo, useState } from 'react';

function scale(series, w, h, pad = 4) {
  if (!series.length) return { d: '', area: '', points: [] };
  const max = Math.max(...series, 1);
  const min = Math.min(...series, 0);
  const span = max - min || 1;
  const step = series.length > 1 ? (w - pad * 2) / (series.length - 1) : 0;
  const points = series.map((v, i) => [pad + i * step, h - pad - ((v - min) / span) * (h - pad * 2)]);
  const d = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p[0].toFixed(2)},${p[1].toFixed(2)}`).join(' ');
  const area = `${d} L${points[points.length - 1][0].toFixed(2)},${h} L${points[0][0].toFixed(2)},${h} Z`;
  return { d, area, points };
}

export function Sparkline({ data = [], height = 46, color = 'var(--accent-2)', strokeWidth = 2, fill = true }) {
  const uid = useId().replace(/:/g, '');
  const w = 100;
  const { d, area, points } = useMemo(() => scale(data.slice(-40), w, height), [data, height]);
  if (!data.length) return <div style={{ height }} />;
  return (
    <svg viewBox={`0 0 ${w} ${height}`} preserveAspectRatio="none" style={{ width: '100%', height, display: 'block' }}>
      <defs>
        <linearGradient id={`sg-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.36" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      {fill ? <path d={area} fill={`url(#sg-${uid})`} /> : null}
      <motion.path
        d={d}
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={{ pathLength: 0, opacity: 0.4 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
        vectorEffect="non-scaling-stroke"
      />
      {points.length ? (
        <circle cx={points[points.length - 1][0]} cy={points[points.length - 1][1]} r="1.8" fill={color} />
      ) : null}
    </svg>
  );
}

export function AreaChart({ series = [], height = 190, labels = [], unit = '', colors = ['var(--accent)', 'var(--accent-2)'], names = [] }) {
  const uid = useId().replace(/:/g, '');
  const [hover, setHover] = useState(null);
  const w = 560;
  const padL = 34;
  const padB = 20;
  const innerH = height - padB - 8;

  const all = series.flat();
  const max = Math.max(...all, 1);
  const niceMax = Math.ceil(max / 10) * 10 || 10;

  const paths = series.map((s) => {
    const step = s.length > 1 ? (w - padL - 8) / (s.length - 1) : 0;
    const pts = s.map((v, i) => [padL + i * step, 8 + innerH - (v / niceMax) * innerH]);
    const d = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
    const area = `${d} L${pts[pts.length - 1]?.[0] || padL},${8 + innerH} L${padL},${8 + innerH} Z`;
    return { d, area, pts };
  });

  const gridLines = [0, 0.25, 0.5, 0.75, 1];

  return (
    <div style={{ position: 'relative' }}>
      <svg
        viewBox={`0 0 ${w} ${height}`}
        style={{ width: '100%', height, display: 'block', overflow: 'visible' }}
        onMouseLeave={() => setHover(null)}
      >
        <defs>
          {colors.map((c, i) => (
            <linearGradient key={i} id={`ag-${uid}-${i}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={c} stopOpacity="0.3" />
              <stop offset="100%" stopColor={c} stopOpacity="0" />
            </linearGradient>
          ))}
        </defs>

        {gridLines.map((g) => {
          const y = 8 + innerH * g;
          return (
            <g key={g}>
              <line x1={padL} x2={w - 4} y1={y} y2={y} stroke="rgba(255,255,255,0.06)" strokeDasharray="3 6" />
              <text x={padL - 8} y={y + 3} fontSize="8" fill="rgba(255,255,255,0.32)" textAnchor="end" fontFamily="JetBrains Mono">
                {Math.round(niceMax * (1 - g))}
              </text>
            </g>
          );
        })}

        {paths.map((p, i) => (
          <g key={i}>
            <path d={p.area} fill={`url(#ag-${uid}-${i})`} />
            <motion.path
              d={p.d}
              fill="none"
              stroke={colors[i % colors.length]}
              strokeWidth="1.9"
              strokeLinecap="round"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1] }}
              vectorEffect="non-scaling-stroke"
            />
          </g>
        ))}

        {hover != null && paths[0] && paths[0].pts[hover] ? (
          <g>
            <line
              x1={paths[0].pts[hover][0]}
              x2={paths[0].pts[hover][0]}
              y1={8}
              y2={8 + innerH}
              stroke="rgba(255,255,255,0.28)"
              strokeDasharray="3 4"
            />
            {paths.map((p, i) =>
              p.pts[hover] ? <circle key={i} cx={p.pts[hover][0]} cy={p.pts[hover][1]} r="3" fill={colors[i % colors.length]} stroke="#05070d" strokeWidth="1.5" /> : null,
            )}
          </g>
        ) : null}

        {labels.map((l, i) => {
          const step = labels.length > 1 ? (w - padL - 8) / (labels.length - 1) : 0;
          if (i % Math.ceil(labels.length / 6) !== 0 && i !== labels.length - 1) return null;
          return (
            <text key={i} x={padL + i * step} y={height - 4} fontSize="8" fill="rgba(255,255,255,0.3)" textAnchor="middle" fontFamily="JetBrains Mono">
              {l}
            </text>
          );
        })}

        {Array.from({ length: Math.min(series[0]?.length || 0, 24) }).map((_, i, arr) => {
          const step = arr.length > 1 ? (w - padL - 8) / (arr.length - 1) : 0;
          return (
            <rect
              key={i}
              x={padL + i * step - step / 2}
              y={0}
              width={Math.max(step, 1)}
              height={height}
              fill="transparent"
              onMouseEnter={() => setHover(i)}
            />
          );
        })}
      </svg>

      <div className="row" style={{ gap: 14, marginTop: 8 }}>
        {series.map((_, i) => (
          <span key={i} className="row tiny muted" style={{ gap: 6 }}>
            <span style={{ width: 8, height: 8, borderRadius: 3, background: colors[i % colors.length], display: 'inline-block' }} />
            {names[i] || `series ${i + 1}`}
            {hover != null && series[i]?.[hover] != null ? (
              <b className="mono" style={{ color: 'var(--text)' }}>
                {series[i][hover]}
                {unit}
              </b>
            ) : null}
          </span>
        ))}
      </div>
    </div>
  );
}

export function Ring({ value = 0, size = 92, thickness = 7, label, sub, tone }) {
  const v = Math.max(0, Math.min(100, Number(value) || 0));
  const r = (size - thickness) / 2;
  const c = 2 * Math.PI * r;
  const stroke = tone || 'url(#ring-grad)';
  return (
    <div style={{ position: 'relative', width: size, height: size }}>
      <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
        <defs>
          <linearGradient id="ring-grad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="var(--accent)" />
            <stop offset="100%" stopColor="var(--accent-2)" />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth={thickness} />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={stroke}
          strokeWidth={thickness}
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c - (v / 100) * c }}
          transition={{ duration: 1, ease: [0.22, 1, 0.36, 1] }}
          style={{ filter: 'drop-shadow(0 0 6px var(--glow))' }}
        />
      </svg>
      <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', textAlign: 'center' }}>
        <div>
          <div style={{ fontFamily: 'var(--display)', fontSize: size > 80 ? 19 : 15, fontWeight: 600 }}>{label ?? `${Math.round(v)}%`}</div>
          {sub ? <div className="tiny muted" style={{ marginTop: -2 }}>{sub}</div> : null}
        </div>
      </div>
    </div>
  );
}

export function Bars({ data = [], height = 120, colors = ['var(--accent)', 'var(--accent-2)'] }) {
  const max = Math.max(...data.map((d) => d.value), 1);
  return (
    <div style={{ display: 'flex', alignItems: 'flex-end', gap: 6, height }}>
      {data.map((d, i) => (
        <div key={i} style={{ flex: 1, display: 'grid', gap: 6, justifyContent: 'center' }} title={`${d.label}: ${d.value}`}>
          <motion.div
            initial={{ height: 0 }}
            animate={{ height: `${Math.max(4, (d.value / max) * (height - 22))}px` }}
            transition={{ delay: i * 0.04, type: 'spring', stiffness: 160, damping: 22 }}
            style={{
              borderRadius: 7,
              background: `linear-gradient(180deg, ${colors[0]}, ${colors[1]})`,
              boxShadow: '0 0 16px -6px var(--glow)',
              minHeight: 4,
            }}
          />
          <div className="tiny muted" style={{ textAlign: 'center', fontSize: 9 }}>{d.label}</div>
        </div>
      ))}
    </div>
  );
}

export function CountUp({ to = 0, decimals = 0, suffix = '' }) {
  const target = Number(to) || 0;
  return (
    <motion.span
      initial={{ opacity: 0.5 }}
      animate={{ opacity: 1 }}
      key={target}
    >
      {target.toFixed(decimals)}
      {suffix}
    </motion.span>
  );
}
