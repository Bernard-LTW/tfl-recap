import type { ReactElement } from 'react';
import { addDays, fmtDate, gbp, monthLabel, weekday, type DayCell, type MonthCell } from '../lib/stats';
import { useTip } from './Tooltip';

const LIGHT = ['var(--seq-0)', 'var(--seq-1)', 'var(--seq-2)', 'var(--seq-3)', 'var(--seq-4)', 'var(--seq-5)'];
const DARK = ['rgba(255,255,255,0.10)', 'rgba(255,255,255,0.32)', 'rgba(255,255,255,0.5)', 'rgba(255,255,255,0.68)', 'rgba(255,255,255,0.84)', '#ffffff'];
export const level = (n: number) => Math.min(n, 5);

interface Props {
  year: number;
  daily: Record<string, DayCell>;
  months: MonthCell[];
  today: string;
  cell?: number;
  dark?: boolean;
  highlight?: { start: string; end: string } | null;
  /** Optional sub-range of the year, e.g. one half for compact layouts. */
  from?: string;
  to?: string;
}

/** GitHub-style contribution graph: one cell per day, Monday-first weeks as columns. */
export function CommuteGraph({ year, daily, months, today, cell = 12, dark = false, highlight, from, to }: Props) {
  const tip = useTip();
  const gap = Math.max(2, Math.round(cell / 4));
  const step = cell + gap;
  const ramp = dark ? DARK : LIGHT;
  const status = new Map(months.map((m) => [m.key, m.status]));
  const rangeStart = from ?? `${year}-01-01`;
  const rangeEnd = to ?? `${year}-12-31`;
  const first = addDays(rangeStart, -weekday(rangeStart));
  const left = dark ? 0 : 28;
  const top = 18;

  const cells: ReactElement[] = [];
  const monthMarks: { x: number; label: string }[] = [];
  let d = first;
  let col = 0;
  while (d <= rangeEnd) {
    for (let row = 0; row < 7; row++, d = addDays(d, 1)) {
      if (d < rangeStart || d > rangeEnd) continue;
      if (d.endsWith('-01') && row < 7) monthMarks.push({ x: left + col * step, label: monthLabel(d.slice(0, 7)) });
      const x = left + col * step;
      const y = top + row * step;
      const st = d > today ? 'future' : status.get(d.slice(0, 7)) ?? 'before';
      const day = daily[d];
      const inStreak = highlight && d >= highlight.start && d <= highlight.end;
      const label = fmtDate(d, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
      if (st === 'missing') {
        cells.push(
          <rect key={d} x={x} y={y} width={cell} height={cell} fill={`url(#hatch-${dark ? 'd' : 'l'})`}
            {...tip(<><strong>{label}</strong><br />No statement for this month</>)} />,
        );
      } else if (st === 'covered') {
        const n = day?.count ?? 0;
        cells.push(
          <rect key={d} x={x} y={y} width={cell} height={cell} rx={2} fill={ramp[level(n)]}
            stroke={inStreak ? (dark ? '#FFB000' : 'var(--tfl-red)') : undefined} strokeWidth={inStreak ? 1.5 : 0}
            tabIndex={dark ? -1 : 0} aria-label={`${label}: ${n} journeys`}
            {...tip(<><strong>{label}</strong><br />{n ? `${n} journey${n > 1 ? 's' : ''} · ${gbp(day!.spent)}` : 'No journeys'}</>)} />,
        );
      } else {
        cells.push(<rect key={d} x={x + 0.5} y={y + 0.5} width={cell - 1} height={cell - 1} rx={2} fill="none" stroke={dark ? 'rgba(255,255,255,0.12)' : 'var(--line)'} strokeWidth={1} />);
      }
    }
    col++;
  }
  const w = left + col * step;
  const h = top + 7 * step;
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} role="group" aria-label={`Journeys per day in ${year}`}>
      <defs>
        <pattern id={`hatch-${dark ? 'd' : 'l'}`} width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="4" height="4" fill={dark ? 'rgba(255,255,255,0.04)' : '#f7f7f9'} />
          <line x1="0" y1="0" x2="0" y2="4" stroke={dark ? 'rgba(255,255,255,0.35)' : 'var(--hatch)'} strokeWidth="1.6" />
        </pattern>
      </defs>
      {monthMarks.map((m) => (
        <text key={m.label} x={m.x} y={11} fontSize={11} fill={dark ? 'rgba(255,255,255,0.8)' : 'var(--ink-3)'}>{m.label}</text>
      ))}
      {!dark && ['Mon', 'Wed', 'Fri'].map((l, i) => (
        <text key={l} x={0} y={top + i * 2 * step + cell - 2} fontSize={10} fill="var(--ink-3)">{l}</text>
      ))}
      {cells}
    </svg>
  );
}

export function GraphLegend() {
  return (
    <div className="legend">
      <span className="ramp">
        Fewer
        {LIGHT.map((c, i) => <span key={i} className="sw" style={{ background: c }} title={i === 5 ? '5+ journeys' : `${i} journeys`} />)}
        More
      </span>
      <span><span className="sw hatch" /> No statement (missing month)</span>
      <span><span className="sw" style={{ outline: '1px solid var(--line)', outlineOffset: -1 }} /> Outside your records</span>
      <span><span className="sw" style={{ outline: '1.5px solid var(--tfl-red)', outlineOffset: -1.5 }} /> Longest streak</span>
    </div>
  );
}
