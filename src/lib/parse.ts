export type Kind = 'rail' | 'bus' | 'topup' | 'refund' | 'incomplete' | 'season' | 'adjustment' | 'other';
export type Mode = 'tube' | 'elizabeth' | 'overground' | 'dlr' | 'national-rail' | 'bus';

export interface Row {
  id: number;
  card: string;
  date: string; // YYYY-MM-DD
  start: string; // HH:MM
  end?: string;
  durationMin?: number;
  raw: string;
  kind: Kind;
  from?: string;
  to?: string;
  mode?: Mode;
  fromMode?: Mode;
  toMode?: Mode;
  route?: string;
  location?: string;
  charge: number;
  credit: number;
  balance: number;
  capped: boolean;
  note: string;
}

const MONTHS: Record<string, string> = {
  Jan: '01', Feb: '02', Mar: '03', Apr: '04', May: '05', Jun: '06',
  Jul: '07', Aug: '08', Sep: '09', Oct: '10', Nov: '11', Dec: '12',
};

/** Minimal RFC-4180 CSV parser → objects keyed by header. Skips blank lines. */
export function parseCsv(text: string): Record<string, string>[] {
  const records: string[][] = [];
  let field = '';
  let rec: string[] = [];
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { rec.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      rec.push(field); field = '';
      if (rec.some((f) => f !== '')) records.push(rec);
      rec = [];
    } else field += c;
  }
  rec.push(field);
  if (rec.some((f) => f !== '')) records.push(rec);
  const [header, ...body] = records;
  if (!header) return [];
  return body.map((r) => Object.fromEntries(header.map((h, i) => [h.trim(), (r[i] ?? '').trim()])));
}

export function cardFromFilename(name: string): string {
  return name
    .replace(/\.csv$/i, '')
    .replace(/\s*\(\d+\)$/, '') // browser duplicate-download suffix
    .replace(/-\d{8}-\d{4}$/, '') // TfL export suffix: -YYYYMMDD-HHMM
    .trim();
}

/**
 * TfL exports name statements with either a 9-digit card ID or the full 12-digit card
 * number that contains it (e.g. 012345678901 ⊃ 123456789). Map each ID onto the
 * shortest known ID it contains, so one card isn't split in two.
 */
export function canonicalCards(ids: string[]): Map<string, string> {
  const unique = [...new Set(ids)].sort((a, b) => a.length - b.length);
  const out = new Map<string, string>();
  for (const id of unique) out.set(id, unique.find((short) => short !== id && id.includes(short)) ?? id);
  return out;
}

const RENAMES: Record<string, string> = {
  'Heathrow T 2 & 3': 'Heathrow Terminals 2 & 3',
  'Elverson Rd': 'Elverson Road',
  'Kings Cross': "King's Cross St Pancras",
};

/** Strip operator suffixes / entrance qualifiers; return a canonical name + the mode they implied. */
export function cleanStation(raw: string): { name: string; mode: Exclude<Mode, 'bus'> } {
  let s = raw.trim();
  let mode: Exclude<Mode, 'bus'> = 'tube';
  const bracket = s.match(/\s*\[([^\]]+)\]$/);
  if (bracket) {
    const first = bracket[1].split('/')[0].trim();
    if (first === 'Elizabeth line') mode = 'elizabeth';
    else if (first === 'London Overground') mode = 'overground';
    else if (first === 'National Rail') mode = 'national-rail';
    else if (first === 'DLR') mode = 'dlr';
    s = s.slice(0, bracket.index);
  }
  if (/\sDLR$/.test(s)) { mode = 'dlr'; s = s.replace(/\sDLR$/, ''); }
  s = s.replace(/\s*\([^)]*\)$/, '').trim();
  return { name: RENAMES[s] ?? s, mode };
}

const MODE_PRIORITY: Exclude<Mode, 'bus'>[] = ['elizabeth', 'overground', 'dlr', 'national-rail', 'tube'];

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

function num(s: string): number {
  if (!s) return 0;
  const n = parseFloat(s);
  return Number.isFinite(n) ? n : 0;
}

export function parseRow(r: Record<string, string>, card: string, id = 0): Row {
  const [d, mon, y] = r.Date.split('-');
  const action = r['Journey/Action'];
  const note = r.Note ?? '';
  const start = r['Start Time'];
  const end = r['End Time'] || undefined;
  const base: Row = {
    id,
    card,
    date: `${y}-${MONTHS[mon]}-${d.padStart(2, '0')}`,
    start,
    end,
    raw: action,
    kind: 'other',
    charge: num(r.Charge),
    credit: num(r.Credit),
    balance: num(r.Balance),
    capped: /daily cap/i.test(note),
    note,
  };
  if (start && end) {
    let dur = toMinutes(end) - toMinutes(start);
    if (dur < 0) dur += 24 * 60;
    base.durationMin = dur;
  }

  const bus = action.match(/^Bus journey, route (\S+)/i);
  if (bus) return { ...base, kind: 'bus', route: bus[1], mode: 'bus' };

  const loc = action.match(/^(Topped[- ]up(?: on touch in)?|Automated Refund|Oyster helpline refund|Season ticket bought|Pay as you go balance adjusted)[^,]*,\s*(.*)$/i);
  if (loc) {
    const verb = loc[1].toLowerCase();
    const kind: Kind = verb.startsWith('topped') ? 'topup'
      : verb.includes('refund') ? 'refund'
      : verb.startsWith('season') ? 'season'
      : 'adjustment';
    return { ...base, kind, location: loc[2] ? cleanStation(loc[2]).name : undefined };
  }

  const journey = action.match(/^(.+?) to (.+)$/);
  if (journey) {
    const [, a, b] = journey;
    const noIn = /\[No touch-in\]/i.test(a);
    const noOut = /\[No touch-out\]/i.test(b);
    const A = noIn ? undefined : cleanStation(a);
    const B = noOut ? undefined : cleanStation(b);
    const modes = [A?.mode, B?.mode].filter(Boolean) as Exclude<Mode, 'bus'>[];
    const mode = MODE_PRIORITY.find((m) => modes.includes(m)) ?? 'tube';
    return { ...base, kind: noIn || noOut ? 'incomplete' : 'rail', from: A?.name, to: B?.name, fromMode: A?.mode, toMode: B?.mode, mode };
  }
  return base;
}

/** Parse one statement file. Statements list newest first; we return oldest first. */
export function parseStatement(text: string, filename: string): Row[] {
  const card = cardFromFilename(filename);
  const rows = parseCsv(text).filter((r) => r.Date).map((r) => parseRow(r, card));
  rows.reverse();
  return rows.sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
}
