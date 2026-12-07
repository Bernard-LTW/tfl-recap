import { useDeferredValue, useMemo, useState } from 'react';
import type { Row } from '../lib/parse';
import { fmtDate, gbp } from '../lib/stats';

const KIND_LABEL: Record<Row['kind'], string> = {
  rail: 'Rail', bus: 'Bus', topup: 'Top-up', refund: 'Refund', incomplete: 'Incomplete',
  season: 'Season', adjustment: 'Adjust', other: 'Other',
};

export function JourneyLog({ rows }: { rows: Row[] }) {
  const [q, setQ] = useState('');
  const dq = useDeferredValue(q.trim().toLowerCase());
  const filtered = useMemo(() => {
    const newest = [...rows].reverse();
    if (!dq) return newest;
    return newest.filter((r) => `${r.raw} ${r.date} ${KIND_LABEL[r.kind]} ${r.route ?? ''}`.toLowerCase().includes(dq));
  }, [rows, dq]);
  return (
    <div>
      <div className="table-tools">
        <input className="search" type="search" placeholder="Search stations, routes, dates…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search journeys" />
        <span className="note" style={{ margin: 0 }}>{filtered.length} of {rows.length} rows</span>
      </div>
      <div className="log">
        <table>
          <thead>
            <tr><th>Date</th><th>Time</th><th>Type</th><th>Journey / action</th><th className="num">Mins</th><th className="num">Charge</th><th className="num">Credit</th><th className="num">Balance</th></tr>
          </thead>
          <tbody>
            {filtered.slice(0, 400).map((r) => (
              <tr key={r.id} className={r.kind === 'incomplete' ? 'penalty' : undefined}>
                <td className="tnum" style={{ whiteSpace: 'nowrap' }}>{fmtDate(r.date, { day: '2-digit', month: 'short', year: 'numeric' })}</td>
                <td className="tnum">{r.start}{r.end ? `–${r.end}` : ''}</td>
                <td><span className="kind">{KIND_LABEL[r.kind]}</span></td>
                <td>{r.kind === 'rail' || r.kind === 'incomplete' ? `${r.from ?? 'No touch-in'} → ${r.to ?? 'No touch-out'}` : r.raw}{r.capped && <span className="kind" style={{ marginLeft: 8, color: 'var(--tfl-blue)' }}>Capped</span>}</td>
                <td className="num">{r.durationMin ?? ''}</td>
                <td className="num">{r.charge ? gbp(r.charge) : r.kind === 'rail' || r.kind === 'bus' ? '£0.00' : ''}</td>
                <td className="num">{r.credit ? gbp(r.credit) : ''}</td>
                <td className="num">{gbp(r.balance)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {filtered.length > 400 && <p className="note">Showing the newest 400 — search to narrow down.</p>}
      </div>
    </div>
  );
}
