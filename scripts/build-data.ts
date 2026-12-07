import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { canonicalCards, parseStatement, type Row } from '../src/lib/parse';

const DATA = join(import.meta.dirname, '..', 'data');
const OUT = join(import.meta.dirname, '..', 'src', 'generated');

const files = readdirSync(DATA).filter((f) => f.toLowerCase().endsWith('.csv')).sort();
const all: Row[] = [];
const statements: { file: string; card: string; months: string[] }[] = [];

for (const file of files) {
  const rows = parseStatement(readFileSync(join(DATA, file), 'utf8'), file);
  statements.push({ file, card: rows[0]?.card ?? '', months: [...new Set(rows.map((r) => r.date.slice(0, 7)))] });
  all.push(...rows);
}

const canon = canonicalCards(all.map((r) => r.card));
for (const r of all) r.card = canon.get(r.card)!;
const merged = [...canon].filter(([a, b]) => a !== b);
if (merged.length) console.log(`↳ merged card IDs: ${merged.map(([a, b]) => `${a} → ${b}`).join(', ')}`);

// De-duplicate overlapping statements (same card, same row).
const seen = new Set<string>();
const rows = all
  .sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start))
  .filter((r) => {
    const k = [r.card, r.date, r.start, r.end, r.raw, r.charge, r.credit, r.balance].join('|');
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  })
  .map((r, i) => ({ ...r, id: i }));

const unknown = rows.filter((r) => r.kind === 'other');
if (unknown.length) console.warn(`⚠ ${unknown.length} unclassified rows:`, unknown.map((r) => r.raw));

const coverage = [...new Set(statements.flatMap((s) => s.months))].sort();
mkdirSync(OUT, { recursive: true });
writeFileSync(join(OUT, 'trips.json'), JSON.stringify({ rows, coverage, cards: [...new Set(rows.map((r) => r.card))] }));
console.log(`✓ ${files.length} statements → ${rows.length} rows, ${coverage.length} months covered`);
