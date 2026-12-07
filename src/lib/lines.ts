import type { Mode } from './parse';

export type LineId =
  | 'bakerloo' | 'central' | 'circle' | 'district' | 'hammersmith' | 'jubilee' | 'metropolitan'
  | 'northern' | 'piccadilly' | 'victoria' | 'waterloo' | 'elizabeth' | 'overground' | 'dlr'
  | 'national-rail' | 'bus';

export const LINES: Record<LineId, { name: string; color: string; ink: string }> = {
  bakerloo: { name: 'Bakerloo', color: '#B36305', ink: '#fff' },
  central: { name: 'Central', color: '#E32017', ink: '#fff' },
  circle: { name: 'Circle', color: '#FFD300', ink: '#000F9F' },
  district: { name: 'District', color: '#00782A', ink: '#fff' },
  hammersmith: { name: 'Hammersmith & City', color: '#F3A9BB', ink: '#000F9F' },
  jubilee: { name: 'Jubilee', color: '#A0A5A9', ink: '#fff' },
  metropolitan: { name: 'Metropolitan', color: '#9B0056', ink: '#fff' },
  northern: { name: 'Northern', color: '#000000', ink: '#fff' },
  piccadilly: { name: 'Piccadilly', color: '#003688', ink: '#fff' },
  victoria: { name: 'Victoria', color: '#0098D4', ink: '#fff' },
  waterloo: { name: 'Waterloo & City', color: '#95CDBA', ink: '#000F9F' },
  elizabeth: { name: 'Elizabeth line', color: '#6950A1', ink: '#fff' },
  overground: { name: 'Overground', color: '#EE7C0E', ink: '#fff' },
  dlr: { name: 'DLR', color: '#00A4A7', ink: '#fff' },
  'national-rail': { name: 'National Rail', color: '#5A5F66', ink: '#fff' },
  bus: { name: 'Buses', color: '#DC241F', ink: '#fff' },
};

/**
 * Best-guess "line you'd have used" for each station in the statements.
 * Statements don't record lines, so this is an estimate; interchange stations
 * are assigned the line most plausible for the usual trips in the statements.
 */
const STATION_LINE: Record<string, LineId> = {
  'London Bridge': 'jubilee', 'Tottenham Court Road': 'northern', 'Leicester Square': 'northern',
  Southwark: 'jubilee', 'Liverpool Street': 'central', 'Green Park': 'jubilee',
  'Covent Garden': 'piccadilly', Waterloo: 'jubilee', Stratford: 'jubilee', Euston: 'northern',
  "Shepherd's Bush": 'central', 'Bond Street': 'jubilee', 'Russell Square': 'piccadilly',
  'Piccadilly Circus': 'piccadilly', Holborn: 'central', 'Gloucester Road': 'piccadilly',
  Southfields: 'district', Paddington: 'bakerloo', 'Euston Square': 'metropolitan',
  'South Kensington': 'piccadilly', Embankment: 'northern', 'Baker Street': 'jubilee',
  Victoria: 'victoria', Knightsbridge: 'piccadilly', "King's Cross St Pancras": 'northern',
  'Goodge Street': 'northern', 'Canada Water': 'jubilee', 'Battersea Power Station': 'northern',
  'Wood Lane': 'circle', Westminster: 'jubilee', 'Warren Street': 'victoria',
  'Canary Wharf': 'jubilee', Vauxhall: 'victoria', 'Tower Hill': 'district', Temple: 'district',
  "St Paul's": 'central', 'South Woodford': 'central', 'Sloane Square': 'district',
  'Putney Bridge': 'district', Monument: 'district', 'Hyde Park Corner': 'piccadilly',
  'Golders Green': 'northern', 'Canning Town': 'jubilee', 'Camden Town': 'northern',
  Arsenal: 'piccadilly', Whitechapel: 'district', 'Westbourne Park': 'hammersmith',
  'West Ham': 'jubilee', 'Wembley Park': 'jubilee', "St James's Park": 'district',
  "Regent's Park": 'bakerloo', Pimlico: 'victoria', 'Oxford Circus': 'central',
  'Old Street': 'northern', 'Notting Hill Gate': 'central', Moorgate: 'northern',
  'Ladbroke Grove': 'hammersmith', 'High Street Kensington': 'district',
  'Elephant & Castle': 'northern', 'Earls Court': 'district', 'Charing Cross': 'northern',
  Blackfriars: 'district', 'Bethnal Green': 'central', 'Mile End': 'district',
  'North Greenwich': 'jubilee', 'Stepney Green': 'district',
};

export function stationLine(name: string, mode?: Mode): LineId | undefined {
  if (mode && mode !== 'tube') return mode as LineId;
  return STATION_LINE[name];
}

export const MODE_LABEL: Record<Mode, string> = {
  tube: 'Underground',
  elizabeth: 'Elizabeth line',
  overground: 'Overground',
  dlr: 'DLR',
  'national-rail': 'National Rail',
  bus: 'Bus',
};

export const MODE_COLOR: Record<Mode, string> = {
  tube: '#0019A8',
  elizabeth: LINES.elizabeth.color,
  overground: LINES.overground.color,
  dlr: LINES.dlr.color,
  'national-rail': LINES['national-rail'].color,
  bus: LINES.bus.color,
};
