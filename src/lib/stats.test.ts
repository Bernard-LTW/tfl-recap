import { describe, expect, it } from 'vitest';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { computeStats, longestStreak, matchPenaltyRefunds, monthStatuses, nightMin, weekday, type Dataset } from './stats';

describe('helpers', () => {
  it('weekday is Monday-first', () => {
    expect(weekday('2026-11-30')).toBe(0); // Monday
    expect(weekday('2026-12-06')).toBe(6); // Sunday
  });
  it('nightMin treats after-midnight as late', () => {
    expect(nightMin('00:30')).toBeGreaterThan(nightMin('23:30'));
    expect(nightMin('05:00')).toBeLessThan(nightMin('08:00'));
  });
  it('longestStreak finds consecutive days across month ends', () => {
    expect(longestStreak(['2025-01-30', '2025-01-31', '2025-02-01', '2025-02-05'])).toEqual({ length: 3, start: '2025-01-30', end: '2025-02-01' });
    expect(longestStreak([])).toBeNull();
  });
});

describe('monthStatuses', () => {
  const data = { rows: [], cards: [], coverage: ['2024-09', '2024-10', '2026-01', '2026-11'] } as Dataset;
  const today = new Date(2026, 11, 6);
  it('labels before / covered / missing / current', () => {
    const s = Object.fromEntries(monthStatuses(data, 2026, today).map((m) => [m.key, m.status]));
    expect(s['2026-01']).toBe('covered');
    expect(s['2026-02']).toBe('missing');
    expect(s['2026-12']).toBe('current');
    const s24 = Object.fromEntries(monthStatuses(data, 2024, today).map((m) => [m.key, m.status]));
    expect(s24['2024-08']).toBe('before');
    expect(s24['2024-11']).toBe('missing');
  });
});

const generated = new URL('../generated/trips.json', import.meta.url);
const dataDir = new URL('../../data/', import.meta.url);
describe.runIf(existsSync(generated))('real statements', () => {
  const data: Dataset = JSON.parse(readFileSync(generated, 'utf8'));
  const today = new Date(2026, 11, 6);
  // Independent read of the raw CSVs, so these checks don't go stale as statements are added.
  const rawLines = readdirSync(dataDir)
    .filter((f) => f.endsWith('.csv'))
    .flatMap((f) => readFileSync(new URL(f, dataDir), 'utf8').split(/\r?\n/))
    .filter((l) => /^\d{2}-[A-Za-z]{3}-\d{4},/.test(l));
  // Overlapping statements repeat rows; the dataset de-duplicates them, so compare unique lines.
  const MON: Record<string, string> = { Jan: '01', Feb: '02', Mar: '03', Apr: '04', May: '05', Jun: '06', Jul: '07', Aug: '08', Sep: '09', Oct: '10', Nov: '11', Dec: '12' };
  const rawMonths = new Set(rawLines.map((l) => `${l.slice(7, 11)}-${MON[l.slice(3, 6)]}`));

  it('keeps every CSV row', () => {
    expect(data.rows).toHaveLength(new Set(rawLines).size);
  });
  it('matches raw counts', () => {
    const count = (needle: string) => [...new Set(rawLines)].filter((l) => l.includes(needle)).length;
    expect(data.rows.filter((r) => r.kind === 'topup')).toHaveLength(count('"Topped'));
    expect(data.rows.filter((r) => r.kind === 'bus')).toHaveLength(count('"Bus journey, route'));
  });
  it('2026 coverage matches the months present in the CSVs', () => {
    const cov = computeStats(data, 2026, today).coverage;
    const covered2026 = [...rawMonths].filter((m) => m.startsWith('2026')).length;
    expect(cov.covered).toBe(covered2026);
    expect(cov.total).toBe(rawMonths.has('2026-12') ? 12 : 11);
  });
  it('all-time journeys = rail + bus + incomplete', () => {
    const s = computeStats(data, 'all', today);
    expect(s.counts.journeys).toBe(s.counts.rail + s.counts.bus + s.counts.incomplete);
    expect(s.topStations.every((x, i, a) => !i || a[i - 1].count >= x.count)).toBe(true);
  });
});

describe('matchPenaltyRefunds', () => {
  const base = { start: '', raw: '', charge: 0, credit: 0, balance: 0, capped: false, note: '', card: 'c' };
  const rows = [
    { ...base, id: 1, date: '2020-03-01', kind: 'incomplete', charge: 10.3 },
    { ...base, id: 2, date: '2020-03-02', kind: 'refund', credit: 10.3, raw: 'Oyster helpline refund, Oxford Circus' },
    { ...base, id: 3, date: '2020-05-10', kind: 'incomplete', charge: 9.8 },
    { ...base, id: 4, date: '2020-06-20', kind: 'refund', credit: 3.6 },
  ] as import('./parse').Row[];
  it('pairs a penalty with a same-amount refund within 30 days', () => {
    const m = matchPenaltyRefunds(rows);
    expect(m.find((p) => p.row.id === 1)?.refund?.id).toBe(2);
  });
  it('leaves penalties without an exact refund unmatched', () => {
    expect(matchPenaltyRefunds(rows).find((p) => p.row.id === 3)?.refund).toBeUndefined();
  });
});
