import { DAY_NAMES } from '../lib/stats';
import { useTip } from './Tooltip';
import { useWidth } from './useWidth';

const HOURS = Array.from({ length: 24 }, (_, i) => (i + 4) % 24); // 04:00 → 03:00

/** GitHub "punch card": weekday × hour, dot area ∝ journeys started. */
export function PunchCard({ punch }: { punch: number[][] }) {
  const tip = useTip();
  const [ref, width] = useWidth<HTMLDivElement>();
  const left = 40;
  const colW = Math.max(14, (width - left) / 24);
  const rowH = 30;
  const max = Math.max(1, ...punch.flat());
  const maxR = Math.min(colW, rowH) / 2 - 1.5;
  const h = rowH * 7 + 24;
  return (
    <div ref={ref} className="graph-wrap">
      <svg width={left + colW * 24} height={h} role="group" aria-label="Journeys by weekday and hour">
        {DAY_NAMES.map((d, r) => (
          <g key={d}>
            <text x={0} y={r * rowH + rowH / 2 + 4} fontSize={11.5} fill="var(--ink-2)">{d}</text>
            <line x1={left} x2={left + colW * 24} y1={r * rowH + rowH / 2} y2={r * rowH + rowH / 2} stroke="var(--line)" strokeWidth={1} />
            {HOURS.map((hr, c) => {
              const n = punch[r][hr];
              const cx = left + c * colW + colW / 2;
              const cy = r * rowH + rowH / 2;
              const label = `${d} ${String(hr).padStart(2, '0')}:00–${String(hr).padStart(2, '0')}:59`;
              return (
                <g key={hr} {...tip(<><strong>{label}</strong><br />{n} journey{n === 1 ? '' : 's'} started</>)}>
                  <rect x={cx - colW / 2} y={cy - rowH / 2} width={colW} height={rowH} fill="transparent" />
                  {n > 0 && <circle cx={cx} cy={cy} r={Math.max(2.5, Math.sqrt(n / max) * maxR)} fill="var(--tfl-blue)" stroke="#fff" strokeWidth={1.5} />}
                </g>
              );
            })}
          </g>
        ))}
        {HOURS.map((hr, c) => (c % 3 === 0 ? (
          <text key={hr} x={left + c * colW + colW / 2} y={h - 4} fontSize={11} fill="var(--ink-3)" textAnchor="middle" className="tnum">{String(hr).padStart(2, '0')}</text>
        ) : null))}
      </svg>
    </div>
  );
}
