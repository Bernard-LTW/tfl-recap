import { describe, expect, it } from 'vitest';
import { parseCsv, parseRow, parseStatement, cleanStation, cardFromFilename, canonicalCards } from './parse';

const HEADER = 'Date,Start Time,End Time,Journey/Action,Charge,Credit,Balance,Note';

describe('parseCsv', () => {
  it('handles quoted fields with commas and the leading blank line', () => {
    const rows = parseCsv(`\n${HEADER}\n15-Jan-2020,08:00,,"Topped-up on touch in, Oxford Circus",,20.00,26.65,""\n`);
    expect(rows).toHaveLength(1);
    expect(rows[0]['Journey/Action']).toBe('Topped-up on touch in, Oxford Circus');
    expect(rows[0].Credit).toBe('20.00');
  });
});

describe('cardFromFilename', () => {
  it('strips the browser download suffix', () => {
    expect(cardFromFilename('123456789 (14).csv')).toBe('123456789');
    expect(cardFromFilename('987654321.csv')).toBe('987654321');
  });
  it('strips the TfL export date suffix', () => {
    expect(cardFromFilename('012345678901-20200101-1200.csv')).toBe('012345678901');
  });
  it('merges a full card number into the short ID it contains', () => {
    const m = canonicalCards(['123456789', '012345678901', '987654321']);
    expect(m.get('012345678901')).toBe('123456789');
    expect(m.get('987654321')).toBe('987654321');
  });
});

describe('cleanStation', () => {
  it.each([
    ['London Bridge [London Underground]', 'London Bridge', 'tube'],
    ['Heathrow T 2 & 3 [Elizabeth line]', 'Heathrow Terminals 2 & 3', 'elizabeth'],
    ['Shoreditch High Street [London Overground]', 'Shoreditch High Street', 'overground'],
    ['Elverson Rd DLR', 'Elverson Road', 'dlr'],
    ['Waterloo (Colonnade) [London Underground]', 'Waterloo', 'tube'],
    ['Paddington (Bakerloo, Circle/District and H&C)', 'Paddington', 'tube'],
    ['Kings Cross [London Underground/National Rail]', "King's Cross St Pancras", 'tube'],
    ['City Thameslink [National Rail]', 'City Thameslink', 'national-rail'],
    ['Oxford Circus', 'Oxford Circus', 'tube'],
  ])('%s', (raw, name, mode) => {
    expect(cleanStation(raw)).toEqual({ name, mode });
  });
});

const row = (r: Partial<Record<string, string>>) => ({
  Date: '15-Jan-2020', 'Start Time': '', 'End Time': '', 'Journey/Action': '',
  Charge: '', Credit: '', Balance: '0', Note: '', ...r,
});

describe('parseRow', () => {
  it('parses a rail journey with duration', () => {
    const r = parseRow(row({ 'Start Time': '09:00', 'End Time': '09:17', 'Journey/Action': 'Bank to Oxford Circus', Charge: '1.45', Balance: '23.75' }), 'c');
    expect(r).toMatchObject({ kind: 'rail', date: '2020-01-15', from: 'Bank', to: 'Oxford Circus', durationMin: 17, charge: 1.45, balance: 23.75, mode: 'tube' });
  });

  it('handles end time after midnight', () => {
    const r = parseRow(row({ 'Start Time': '23:50', 'End Time': '00:35', 'Journey/Action': 'Holborn to Oxford Circus', Charge: '.00', Note: 'This journey was cheaper or free today because you reached a daily cap' }), 'c');
    expect(r.durationMin).toBe(45);
    expect(r.capped).toBe(true);
    expect(r.charge).toBe(0);
  });

  it('parses bus journeys', () => {
    const r = parseRow(row({ 'Start Time': '23:30', 'Journey/Action': 'Bus journey, route 24', Charge: '0.15' }), 'c');
    expect(r).toMatchObject({ kind: 'bus', route: '24', mode: 'bus' });
  });

  it.each([
    ['Topped up, Oxford Circus', 'topup', 'Oxford Circus'],
    ['Topped-up on touch in, Bank', 'topup', 'Bank'],
    ['Automated Refund, Bank', 'refund', 'Bank'],
    ['Oyster helpline refund, Oxford Circus', 'refund', 'Oxford Circus'],
    ['Season ticket bought, Oxford Circus', 'season', 'Oxford Circus'],
    ['Pay as you go balance adjusted, Stratford', 'adjustment', 'Stratford'],
  ])('classifies %s', (action, kind, location) => {
    expect(parseRow(row({ 'Journey/Action': action }), 'c')).toMatchObject({ kind, location });
  });

  it('parses incomplete journeys as penalties', () => {
    const out = parseRow(row({ 'Journey/Action': 'Oxford Circus to [No touch-out]', Charge: '9.80' }), 'c');
    expect(out).toMatchObject({ kind: 'incomplete', from: 'Oxford Circus', to: undefined, charge: 9.8 });
    const inn = parseRow(row({ 'Journey/Action': '[No touch-in] to Stratford', Charge: '4.40' }), 'c');
    expect(inn).toMatchObject({ kind: 'incomplete', from: undefined, to: 'Stratford' });
  });
});

describe('parseStatement', () => {
  it('returns rows oldest first', () => {
    const rows = parseStatement(`\n${HEADER}\n01-Jun-2020,18:00,18:14,"Bank to Oxford Circus",1.15,,18.10,""\n01-Jun-2020,08:00,08:19,"Oxford Circus to Bank",1.90,,19.25,""\n`, '123456789 (15).csv');
    expect(rows.map((r) => r.start)).toEqual(['08:00', '18:00']);
    expect(rows[0].card).toBe('123456789');
  });
});

describe('top-up without a location', () => {
  it('still classifies as topup', () => {
    expect(parseRow(row({ 'Journey/Action': 'Topped up,', Credit: '10.00' }), 'c')).toMatchObject({ kind: 'topup', location: undefined, credit: 10 });
  });
});
