import { monthLabel, type MonthCell } from '../lib/stats';
import { useTip } from './Tooltip';

const STATUS_TEXT: Record<MonthCell['status'], string> = {
  covered: 'statement loaded',
  missing: 'no statement — missing data',
  current: 'month in progress',
  before: 'before your first statement',
  future: 'not yet',
};

export function MonthStrip({ months }: { months: MonthCell[] }) {
  const tip = useTip();
  const max = Math.max(1, ...months.map((m) => m.journeys));
  const showYear = months.length > 12;
  return (
    <div className="month-strip" role="list" aria-label="Statement coverage by month">
      {months.map((m) => (
        <div key={m.key} role="listitem" tabIndex={0} className={`m ${m.status}`} aria-label={`${monthLabel(m.key)} ${m.key.slice(0, 4)}: ${STATUS_TEXT[m.status]}${m.status === 'covered' ? `, ${m.journeys} journeys` : ''}`}
          {...tip(<><strong>{monthLabel(m.key)} {m.key.slice(0, 4)}</strong><br />{STATUS_TEXT[m.status]}{m.status === 'covered' && <><br />{m.journeys} journeys</>}</>)}>
          <i>{m.status === 'covered' && <b style={{ height: `${Math.max(8, (m.journeys / max) * 100)}%` }} />}</i>
          {showYear && m.key.endsWith('-01') ? `'${m.key.slice(2, 4)}` : monthLabel(m.key)[0]}
        </div>
      ))}
    </div>
  );
}
