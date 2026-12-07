import { useState } from 'react';
import { fmtDate, gbp, monthLabel, type Stats } from '../lib/stats';
import { useTip } from './Tooltip';
import { useWidth } from './useWidth';

function niceMax(v: number) {
  const steps = [10, 20, 25, 50, 100, 150, 200, 250, 500, 1000];
  return steps.find((s) => s >= v) ?? Math.ceil(v / 500) * 500;
}

/** Monthly spend bars; missing months are drawn as hatched ghosts so a gap never reads as £0. */
export function SpendChart({ months }: { months: Stats['months'] }) {
  const tip = useTip();
  const [ref, width] = useWidth<HTMLDivElement>();
  const visible = months.filter((m) => m.status !== 'before' && m.status !== 'future');
  const h = 200, left = 40, bottom = 22, top = 8;
  const max = niceMax(Math.max(10, ...visible.map((m) => m.spent)));
  const plotH = h - bottom - top;
  const slot = (width - left) / Math.max(1, visible.length);
  const bw = Math.max(4, Math.min(36, slot - 2));
  const ticks = [0, max / 2, max];
  const many = visible.length > 14;
  return (
    <div ref={ref}>
      <svg width={width} height={h} role="group" aria-label="Spend by month">
        <defs>
          <pattern id="hatch-bar" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="5" stroke="var(--hatch)" strokeWidth="1.6" />
          </pattern>
        </defs>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={left} x2={width} y1={top + plotH - (t / max) * plotH} y2={top + plotH - (t / max) * plotH} stroke="var(--line)" />
            <text x={left - 6} y={top + plotH - (t / max) * plotH + 4} fontSize={11} textAnchor="end" fill="var(--ink-3)" className="tnum">£{t}</text>
          </g>
        ))}
        {visible.map((m, i) => {
          const x = left + i * slot + (slot - bw) / 2;
          const bh = (m.spent / max) * plotH;
          const label = `${monthLabel(m.key)} ${m.key.slice(0, 4)}`;
          const showLabel = !many || m.key.endsWith('-01') || i === 0;
          return (
            <g key={m.key} tabIndex={0} aria-label={m.status === 'covered' ? `${label}: ${gbp(m.spent)}` : `${label}: no statement`}
              {...tip(<><strong>{label}</strong><br />{m.status === 'covered' ? <>{gbp(m.spent)} · {m.journeys} journeys</> : m.status === 'current' ? 'In progress — no statement yet' : 'No statement — missing data'}</>)}>
              <rect x={left + i * slot} y={top} width={slot} height={plotH} fill="transparent" />
              {m.status === 'covered' && bh > 0 && (
                <path d={`M${x},${top + plotH} v${-Math.max(0, bh - 4)} q0,-4 4,-4 h${bw - 8} q4,0 4,4 v${Math.max(0, bh - 4)} z`} fill="var(--tfl-blue)" />
              )}
              {(m.status === 'missing' || m.status === 'current') && (
                <rect x={x} y={top + plotH * 0.35} width={bw} height={plotH * 0.65} fill={m.status === 'missing' ? 'url(#hatch-bar)' : 'none'} stroke="var(--hatch)" strokeWidth={1} />
              )}
              {m.status === 'covered' && m.spent === 0 && m.journeys > 0 && slot >= 44 && (
                <text x={left + i * slot + slot / 2} y={top + plotH - 6} fontSize={10.5} textAnchor="middle" fill="var(--ink-3)">season</text>
              )}
              {showLabel && (
                <text x={left + i * slot + slot / 2} y={h - 6} fontSize={11} textAnchor="middle" fill="var(--ink-3)">
                  {many ? `${monthLabel(m.key)} '${m.key.slice(2, 4)}` : monthLabel(m.key)}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

const CARD_COLORS = ['var(--tfl-blue)', 'var(--tfl-red)'];

/** Card balance over time as step lines, one per card, with a nearest-point crosshair. */
export function BalanceLine({ balance, cards, months }: { balance: Stats['balance']; cards: string[]; months: Stats['months'] }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  if (!balance.length) return <p className="note">No balance data for this period.</p>;
  const h = 200, left = 40, bottom = 22, top = 10;
  const ts = balance.map((b) => new Date(b.t).getTime());
  const t0 = Math.min(...ts), t1 = Math.max(...ts);
  const lo = Math.min(0, ...balance.map((b) => b.balance));
  const hi = niceMax(Math.max(...balance.map((b) => b.balance)));
  const plotH = h - top - bottom;
  const x = (t: number) => left + ((t - t0) / Math.max(1, t1 - t0)) * (width - left - 8);
  const y = (v: number) => top + plotH - ((v - lo) / (hi - lo)) * plotH;
  const series = cards.map((c) => balance.map((b, i) => ({ ...b, i })).filter((b) => b.card === c)).filter((s) => s.length);
  // Break the line wherever a missing month sits between two points, rather than implying a flat balance.
  const missingKeys = months.filter((m) => m.status === 'missing').map((m) => m.key);
  const gapBetween = (a: string, b: string) => missingKeys.some((k) => k > a.slice(0, 7) && k < b.slice(0, 7));
  const path = (pts: typeof series[number]) =>
    pts.map((p, k) => {
      const X = x(ts[p.i]), Y = y(p.balance);
      if (!k || gapBetween(pts[k - 1].date, p.date)) return `M${X},${Y}`;
      return `H${X}V${Y}`;
    }).join('');
  const monthEdge = (key: string, end = false) => {
    const [yy, mm] = key.split('-').map(Number);
    return Date.UTC(yy, mm - 1 + (end ? 1 : 0), 1);
  };
  const bands = missingKeys
    .map((k) => [Math.max(t0, monthEdge(k)), Math.min(t1, monthEdge(k, true))])
    .filter(([a, b]) => b > a);
  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const px = e.clientX - e.currentTarget.getBoundingClientRect().left;
    let best = 0;
    for (let i = 1; i < ts.length; i++) if (Math.abs(x(ts[i]) - px) < Math.abs(x(ts[best]) - px)) best = i;
    setHover(best);
  };
  const hp = hover !== null ? balance[hover] : null;
  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <svg width={width} height={h} onPointerMove={onMove} onPointerLeave={() => setHover(null)} role="img"
        aria-label={`Card balance ranged from ${gbp(Math.min(...balance.map((b) => b.balance)))} to ${gbp(Math.max(...balance.map((b) => b.balance)))}`}>
        {[lo, 0, hi / 2, hi].filter((v, i, a) => a.indexOf(v) === i && !(v < 0 && -v / (hi - lo) < 0.15)).map((t) => (
          <g key={t}>
            <line x1={left} x2={width} y1={y(t)} y2={y(t)} stroke={t === 0 ? '#b9bdc6' : 'var(--line)'} />
            <text x={left - 6} y={y(t) + 4} fontSize={11} textAnchor="end" fill="var(--ink-3)" className="tnum">{t < 0 ? `-£${-t}` : `£${t}`}</text>
          </g>
        ))}
        <defs>
          <pattern id="hatch-bal" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="5" stroke="var(--hatch)" strokeWidth="1.2" />
          </pattern>
        </defs>
        {bands.map(([a, b]) => <rect key={a} x={x(a)} y={top} width={x(b) - x(a)} height={plotH} fill="url(#hatch-bal)" opacity={0.7} />)}
        {series.map((s) => (
          <path key={s[0].card} d={path(s)} fill="none" stroke={CARD_COLORS[cards.indexOf(s[0].card) % 2]} strokeWidth={2} />
        ))}
        {[t0, t1].map((t, i) => (
          <text key={t} x={x(t)} y={h - 6} fontSize={11} fill="var(--ink-3)" textAnchor={i ? 'end' : 'start'}>{fmtDate(new Date(t).toISOString().slice(0, 10), { month: 'short', year: 'numeric' })}</text>
        ))}
        {hp && (
          <g pointerEvents="none">
            <line x1={x(ts[hover!])} x2={x(ts[hover!])} y1={top} y2={top + plotH} stroke="var(--ink-3)" />
            <circle cx={x(ts[hover!])} cy={y(hp.balance)} r={4.5} fill={CARD_COLORS[cards.indexOf(hp.card) % 2]} stroke="#fff" strokeWidth={2} />
          </g>
        )}
      </svg>
      {hp && (
        <div className="tooltip" style={{ position: 'absolute', left: x(ts[hover!]), top: y(hp.balance) }}>
          <strong>{gbp(hp.balance)}</strong><br />{fmtDate(hp.date)} · card …{hp.card.slice(-4)}
        </div>
      )}
      {series.length > 1 && (
        <div className="legend">
          {series.map((s) => <span key={s[0].card}><span className="sw" style={{ background: CARD_COLORS[cards.indexOf(s[0].card) % 2] }} /> Card …{s[0].card.slice(-4)}</span>)}
        </div>
      )}
    </div>
  );
}
