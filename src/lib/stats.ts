import type { Mode, Row } from './parse';
import { stationLine, type LineId } from './lines';

export interface Dataset {
  rows: Row[];
  coverage: string[]; // YYYY-MM months that have a statement
  cards: string[];
}

export type YearFilter = number | 'all';
export type MonthStatus = 'covered' | 'missing' | 'current' | 'before' | 'future';

export interface MonthCell {
  key: string;
  status: MonthStatus;
  journeys: number;
  spent: number;
}

export interface DayCell { count: number; spent: number }

const JOURNEY_KINDS = new Set(['rail', 'bus', 'incomplete']);
export const isJourney = (r: Row) => JOURNEY_KINDS.has(r.kind);

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const monthLabel = (key: string) => MONTH_NAMES[Number(key.slice(5, 7)) - 1];

export const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};
/** Minutes since 04:00, so 00:30 sorts as "later" than 23:30. */
export const nightMin = (hhmm: string) => (toMin(hhmm) - 240 + 1440) % 1440;
/** Monday = 0 */
export const weekday = (date: string) => (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7;

export function addDays(date: string, n: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export const monthKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

function monthsBetween(a: string, b: string): string[] {
  const out: string[] = [];
  let [y, m] = a.split('-').map(Number);
  const [by, bm] = b.split('-').map(Number);
  while (y < by || (y === by && m <= bm)) {
    out.push(`${y}-${String(m).padStart(2, '0')}`);
    m++;
    if (m > 12) { m = 1; y++; }
  }
  return out;
}

export function years(data: Dataset): number[] {
  return [...new Set(data.rows.map((r) => Number(r.date.slice(0, 4))))].sort();
}

export function monthStatuses(data: Dataset, filter: YearFilter, today: Date): MonthCell[] {
  const first = data.coverage[0];
  const now = monthKey(today);
  const covered = new Set(data.coverage);
  const keys = filter === 'all' ? monthsBetween(first, now) : monthsBetween(`${filter}-01`, `${filter}-12`);
  return keys.map((key) => ({
    key,
    status: covered.has(key) ? 'covered' : key < first ? 'before' : key > now ? 'future' : key === now ? 'current' : 'missing',
    journeys: 0,
    spent: 0,
  }));
}

export interface Streak { length: number; start: string; end: string }

export function longestStreak(days: string[]): Streak | null {
  const sorted = [...new Set(days)].sort();
  if (!sorted.length) return null;
  let best: Streak = { length: 1, start: sorted[0], end: sorted[0] };
  let cur: Streak = { ...best };
  for (let i = 1; i < sorted.length; i++) {
    if (addDays(sorted[i - 1], 1) === sorted[i]) {
      cur = { ...cur, length: cur.length + 1, end: sorted[i] };
    } else {
      cur = { length: 1, start: sorted[i], end: sorted[i] };
    }
    if (cur.length > best.length) best = { ...cur };
  }
  return best;
}

const median = (xs: number[]) => {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
};

const routeKey = (a: string, b: string) => [a, b].sort().join(' ⇄ ');

function tally<T extends string>(items: T[]): { key: T; count: number }[] {
  const m = new Map<T, number>();
  for (const i of items) m.set(i, (m.get(i) ?? 0) + 1);
  return [...m.entries()].map(([key, count]) => ({ key, count })).sort((a, b) => b.count - a.count || a.key.localeCompare(b.key));
}

export interface Penalty { row: Row; refund?: Row }

/**
 * Pair each incomplete journey with the refund that cancelled it: a helpline refund,
 * automated refund or balance adjustment on the same card, for exactly the same amount,
 * credited within 30 days afterwards. Each refund pays off at most one penalty.
 */
export function matchPenaltyRefunds(rows: Row[]): Penalty[] {
  const credits = rows.filter((r) => (r.kind === 'refund' || r.kind === 'adjustment') && r.credit > 0);
  const used = new Set<number>();
  return rows
    .filter((r) => r.kind === 'incomplete')
    .map((row) => {
      const refund = credits.find((c) =>
        !used.has(c.id) && c.card === row.card && Math.abs(c.credit - row.charge) < 0.005 &&
        c.date >= row.date && c.date <= addDays(row.date, 30));
      if (refund) used.add(refund.id);
      return { row, refund };
    });
}

export function computeStats(data: Dataset, filter: YearFilter, today = new Date()) {
  const rows = filter === 'all' ? data.rows : data.rows.filter((r) => r.date.startsWith(String(filter)));
  const journeys = rows.filter(isJourney);
  const rail = journeys.filter((r) => r.kind === 'rail');
  const bus = journeys.filter((r) => r.kind === 'bus');
  const incomplete = rows.filter((r) => r.kind === 'incomplete');

  const spent = journeys.reduce((s, r) => s + r.charge, 0);
  const refunds = rows.filter((r) => r.kind === 'refund' || r.kind === 'adjustment').reduce((s, r) => s + r.credit, 0);
  const topups = rows.filter((r) => r.kind === 'topup');

  // Per day
  const daily: Record<string, DayCell> = {};
  for (const r of journeys) {
    const d = (daily[r.date] ??= { count: 0, spent: 0 });
    d.count++;
    d.spent += r.charge;
  }
  const dayKeys = Object.keys(daily).sort();
  const busiest = dayKeys.reduce<string | null>((best, d) => (!best || daily[d].count > daily[best].count ? d : best), null);
  const streak = longestStreak(dayKeys);

  // Months
  const months = monthStatuses(data, filter, today);
  const monthIdx = new Map(months.map((m, i) => [m.key, i]));
  for (const r of journeys) {
    const i = monthIdx.get(r.date.slice(0, 7));
    if (i !== undefined) { months[i].journeys++; months[i].spent += r.charge; }
  }
  const counted = months.filter((m) => m.status === 'covered' || m.status === 'missing');
  const coverage = { covered: counted.filter((m) => m.status === 'covered').length, total: counted.length };

  // When
  const punch = DAY_NAMES.map(() => Array<number>(24).fill(0));
  for (const r of journeys) if (r.start) punch[weekday(r.date)][Number(r.start.slice(0, 2))]++;
  const byNight = [...journeys].filter((r) => r.start).sort((a, b) => nightMin(a.start) - nightMin(b.start));
  const earliest = byNight[0];
  const latest = byNight[byNight.length - 1];
  const peakHour = tally(journeys.filter((r) => r.start).map((r) => r.start.slice(0, 2))).at(0);
  const peakDay = tally(journeys.map((r) => DAY_NAMES[weekday(r.date)])).at(0);
  const typicalStart = tally(
    journeys.filter((r) => r.start).map((r) => {
      const m = Math.round(toMin(r.start) / 10) * 10;
      return `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
    }),
  ).at(0);

  // Where
  const stationTaps = rail.concat(incomplete).flatMap((r) => [r.from, r.to].filter(Boolean) as string[]);
  const stationModes = new Map<string, Mode | undefined>();
  for (const r of rail.concat(incomplete)) {
    if (r.from) stationModes.set(r.from, stationModes.get(r.from) ?? r.fromMode);
    if (r.to) stationModes.set(r.to, stationModes.get(r.to) ?? r.toMode);
  }
  const topStations = tally(stationTaps).map(({ key, count }) => ({ name: key, count, line: stationLine(key, stationModes.get(key)) }));

  const routeRows = new Map<string, Row[]>();
  for (const r of rail) {
    if (!r.from || !r.to) continue;
    const k = routeKey(r.from, r.to);
    if (!routeRows.has(k)) routeRows.set(k, []);
    routeRows.get(k)!.push(r);
  }
  const topRoutes = [...routeRows.entries()]
    .map(([key, rs]) => {
      const [a, b] = key.split(' ⇄ ');
      const durations = rs.map((r) => r.durationMin ?? 0).filter(Boolean);
      return {
        key, a, b, count: rs.length,
        lineA: stationLine(a, stationModes.get(a)),
        lineB: stationLine(b, stationModes.get(b)),
        medianMin: median(durations),
        spent: rs.reduce((s, r) => s + r.charge, 0),
      };
    })
    .sort((x, y) => y.count - x.count || x.key.localeCompare(y.key));

  const modes = tally(journeys.map((r) => r.mode ?? 'tube'));
  const lineHits: LineId[] = [];
  for (const r of journeys) {
    if (r.kind === 'bus') { lineHits.push('bus'); continue; }
    const ls = new Set([r.from && stationLine(r.from, r.fromMode), r.to && stationLine(r.to, r.toMode)].filter(Boolean) as LineId[]);
    lineHits.push(...ls);
  }
  const lines = tally(lineHits);
  const busRoutes = tally(bus.map((r) => r.route!));

  // Time
  const minutes = journeys.reduce((s, r) => s + (r.durationMin ?? 0), 0);
  const longest = rail.reduce<Row | null>((b, r) => ((r.durationMin ?? 0) > (b?.durationMin ?? -1) ? r : b), null);

  // Money extras
  const capDays = new Set(rows.filter((r) => r.capped).map((r) => r.date));
  const balance = rows.filter((r) => r.balance !== undefined).map((r) => ({ t: `${r.date}T${r.start || '00:00'}`, date: r.date, balance: r.balance, card: r.card }));

  // Season ticket value estimate
  const seasonBuys = data.rows.filter((r) => r.kind === 'season');
  const seasonCards = new Set(seasonBuys.map((r) => r.card));
  const paygFares = new Map<string, number[]>();
  for (const r of data.rows) {
    if (r.kind !== 'rail' || seasonCards.has(r.card) || r.charge <= 0 || r.capped || !r.from || !r.to) continue;
    const k = routeKey(r.from, r.to);
    if (!paygFares.has(k)) paygFares.set(k, []);
    paygFares.get(k)!.push(r.charge);
  }
  const allPayg = [...paygFares.values()].flat();
  const seasonJourneys = rail.filter((r) => seasonCards.has(r.card) && r.charge === 0);
  const seasonValue = seasonJourneys.reduce((s, r) => s + (median(paygFares.get(routeKey(r.from!, r.to!)) ?? []) || median(allPayg)), 0);

  const firstJourney = journeys[0];
  const lastJourney = journeys[journeys.length - 1];

  return {
    filter,
    rows,
    journeys,
    counts: { journeys: journeys.length, rail: rail.length, bus: bus.length, incomplete: incomplete.length },
    spent,
    refunds,
    topups: { count: topups.length, total: topups.reduce((s, r) => s + r.credit, 0) },
    avgFare: journeys.length ? spent / journeys.length : 0,
    daily,
    daysTravelled: dayKeys.length,
    busiest: busiest ? { date: busiest, ...daily[busiest] } : null,
    streak,
    months,
    coverage,
    punch,
    earliest,
    latest,
    peakHour,
    peakDay,
    typicalStart,
    topStations,
    stationsVisited: topStations.length,
    topRoutes,
    modes,
    lines,
    busRoutes,
    minutes,
    longest,
    capDays: capDays.size,
    balance,
    penalties: (() => {
      const items = matchPenaltyRefunds(data.rows).filter((p) => incomplete.includes(p.row));
      const total = items.reduce((t, p) => t + p.row.charge, 0);
      const refunded = items.reduce((t, p) => t + (p.refund ? p.row.charge : 0), 0);
      return { items, total, refunded, net: total - refunded, outstanding: items.filter((p) => !p.refund).length };
    })(),
    season: seasonBuys.length
      ? { boughtOn: seasonBuys[0].date, journeys: seasonJourneys.length, estValue: seasonValue }
      : null,
    firstJourney,
    lastJourney,
  };
}

export type Stats = ReturnType<typeof computeStats>;

export const gbp = (n: number, dp = 2) => `£${n.toLocaleString('en-GB', { minimumFractionDigits: dp, maximumFractionDigits: dp })}`;
export const fmtDate = (d: string, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }) =>
  new Date(`${d}T00:00:00Z`).toLocaleDateString('en-GB', { timeZone: 'UTC', ...opts });
