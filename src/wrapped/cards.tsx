import { useEffect, useRef, useState, type ReactNode } from 'react';
import { toPng } from 'html-to-image';
import { DAY_NAMES, fmtDate, gbp, monthLabel, type Stats } from '../lib/stats';
import { LINES, type LineId } from '../lib/lines';
import { Roundel } from '../components/Roundel';
import { BeckRoute } from '../components/Places';
import { CommuteGraph } from '../components/CommuteGraph';
import { Icon } from '../components/Icon';

export interface Card {
  id: string;
  bg: string;
  ink?: string; // set for light backgrounds
  render: () => ReactNode;
  actions?: () => ReactNode;
}

const reduced = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function CountUp({ to, format = (n) => Math.round(n).toLocaleString('en-GB'), ms = 1300 }: { to: number; format?: (n: number) => string; ms?: number }) {
  const [v, setV] = useState(reduced() ? to : 0);
  useEffect(() => {
    if (reduced()) return;
    let raf = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / ms);
      setV(to * (1 - Math.pow(1 - p, 3)));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to, ms]);
  return <>{format(v)}</>;
}

const PERSONALITY: Partial<Record<LineId, [string, string]>> = {
  jubilee: ['The Silver Bullet', 'Brutalist stations, platform-edge doors and a train every two minutes. You like things efficient and a little bit futuristic.'],
  district: ['The Scenic Route', 'Unhurried, half above ground, and you get there in the end. You think the journey is part of the point.'],
  northern: ['The Split Personality', 'Two branches and endless options. You keep your plans open until the last possible moment.'],
  central: ['The Main Character', 'Loud, hot, and straight through the middle of everything.'],
  piccadilly: ['The Jet-Setter', 'Always halfway to Heathrow, and halfway to a holiday.'],
  elizabeth: ['The Upgrade', 'Air-con, wide carriages, and slightly smug about it.'],
  victoria: ['The Speedrunner', 'You know which carriage stops by the exit.'],
  overground: ['The Explorer', 'Orbiting the city, finding the bits other people miss.'],
  dlr: ['The Front-Seat Driver', "No driver means you're the driver. You've sat at the front, haven't you?"],
  bus: ['The Top Decker', 'Front seat, upstairs, every time.'],
  bakerloo: ['The Vintage Soul', 'Original 1972 stock and proud of it.'],
};
const LIGHT_LINES = new Set<LineId>(['jubilee', 'circle', 'hammersmith', 'waterloo']);

function Stat({ k, v }: { k: string; v: ReactNode }) {
  return <div><div className="k">{k}</div><div className="v">{v}</div></div>;
}

function ShareCard({ s, year, innerRef }: { s: Stats; year: number; innerRef: React.Ref<HTMLDivElement> }) {
  const topLine = s.lines[0]?.key;
  return (
    <div ref={innerRef} style={{ background: 'var(--tfl-blue)', padding: 22, display: 'grid', gap: 16, fontVariationSettings: "'ROND' var(--rond)" }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <Roundel size={46} text={String(year)} bar="#fff" textColor="#0019A8" />
        <div>
          <div style={{ fontSize: 12, letterSpacing: '0.14em', textTransform: 'uppercase', opacity: 0.8, fontWeight: 700 }}>Oyster Wrapped</div>
          <div style={{ fontSize: 22, fontWeight: 800 }}>My {year} on the network</div>
        </div>
      </div>
      <div className="card-grid">
        <Stat k="Journeys" v={s.counts.journeys} />
        <Stat k="Time travelling" v={`${Math.round(s.minutes / 60)}h`} />
        <Stat k="Home station" v={<span style={{ fontSize: 18 }}>{s.topStations[0]?.name}</span>} />
        <Stat k="Top line" v={<span style={{ fontSize: 18 }}>{topLine ? LINES[topLine].name : '—'}</span>} />
        <Stat k="Spent" v={gbp(s.spent, 0)} />
        <Stat k="Longest streak" v={`${s.streak?.length ?? 0} days`} />
      </div>
      <div style={{ fontSize: 11.5, opacity: 0.75 }}>
        From {s.coverage.covered} of {s.coverage.total} months of statements
      </div>
    </div>
  );
}

function SummaryCard({ s, year, onReady }: { s: Stats; year: number; onReady: (el: HTMLDivElement | null) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => onReady(ref.current), [onReady]);
  return (
    <>
      <div className="kicker rise">That's a wrap</div>
      <div className="rise d1"><ShareCard s={s} year={year} innerRef={ref} /></div>
      <div style={{ height: 56 }} />
    </>
  );
}

export function buildCards(s: Stats, year: number, todayStr: string): Card[] {
  const missing = s.months.filter((m) => m.status === 'missing');
  const covered = s.months.filter((m) => m.status === 'covered');
  const home = s.topStations[0];
  const second = s.topStations[1];
  const taps = s.topStations.reduce((t, x) => t + x.count, 0) || 1;
  const topLine = s.lines.find((l) => l.key !== 'bus')?.key ?? s.lines[0]?.key ?? 'jubilee';
  const [pName, pBlurb] = PERSONALITY[topLine] ?? ['The Regular', 'Same platform, same carriage, same time. Reliability is your love language.'];
  const hours = s.minutes / 60;
  const hourCounts = Array.from({ length: 24 }, (_, h) => s.punch.reduce((t, row) => t + row[h], 0));
  const maxHour = Math.max(1, ...hourCounts);
  let shareEl: HTMLDivElement | null = null;

  const cards: Card[] = [
    {
      id: 'intro',
      bg: 'var(--tfl-blue)',
      render: () => (
        <>
          <div className="rise"><Roundel size={110} text={String(year)} bar="#fff" textColor="#0019A8" /></div>
          <div className="big rise d1">Your {year}<br />on the network</div>
          <p className="rise d2">Let's look back at every tap in, tap out and top-up.</p>
          <div className="rise d3" style={{ display: 'grid', gap: 8 }}>
            <div className="small">Based on {s.coverage.covered} of {s.coverage.total} months of statements</div>
            <div className="pillrow">
              {s.months.filter((m) => m.status === 'covered' || m.status === 'missing').map((m) => (
                <span key={m.key} className={`pill ${m.status === 'missing' ? 'hatch' : ''}`} title={m.status === 'missing' ? 'No statement' : undefined}>{monthLabel(m.key)}</span>
              ))}
            </div>
            {missing.length > 0 && <div className="small">Hatched months had no statement, so they're left out rather than counted as zero.</div>}
          </div>
        </>
      ),
    },
    {
      id: 'journeys',
      bg: 'var(--tfl-deep)',
      render: () => (
        <>
          <div className="kicker rise">You tapped through the barriers</div>
          <div className="hero rise d1"><CountUp to={s.counts.journeys} /></div>
          <div className="big rise d1" style={{ fontSize: 30 }}>journeys</div>
          <p className="rise d2">{s.counts.rail} by rail, {s.counts.bus} by bus, across {s.daysTravelled} different days.</p>
          <p className="rise d3">That's <b><CountUp to={hours} format={(n) => Math.round(n).toString()} /> hours</b> in transit, about {(s.minutes / 1440).toFixed(1)} whole days. You could have flown London to New York <b>{Math.floor(s.minutes / 480)}</b> times.</p>
        </>
      ),
    },
  ];

  if (home) {
    cards.push({
      id: 'home',
      bg: '#ffffff',
      ink: '#0b0c0c',
      render: () => (
        <>
          <div className="kicker rise" style={{ color: 'var(--tfl-blue)' }}>Your home station</div>
          <div className="rise d1" style={{ display: 'grid', placeItems: 'center', margin: '8px 0' }}>
            <svg viewBox="0 0 320 160" width="100%" role="img" aria-label={home.name}>
              <circle cx="160" cy="80" r="62" fill="none" stroke="#DC241F" strokeWidth="26" />
              <rect x="6" y="60" width="308" height="40" fill="#0019A8" />
              <text x="160" y="81" fill="#fff" fontSize={home.name.length > 16 ? 19 : 24} fontWeight="700" textAnchor="middle" dominantBaseline="middle">{home.name.toUpperCase()}</text>
            </svg>
          </div>
          <div className="hero rise d2" style={{ color: 'var(--tfl-blue)', fontSize: 'clamp(64px, 20vw, 96px)' }}><CountUp to={home.count} /></div>
          <p className="rise d2">taps at {home.name}. That's {Math.round((home.count / taps) * 100)}% of every tap you made.</p>
          {second && <p className="rise d3 small" style={{ opacity: 1, color: 'var(--ink-2)' }}>Runner-up: {second.name}, with {second.count} taps.</p>}
        </>
      ),
    });
  }

  if (s.topRoutes.length) {
    cards.push({
      id: 'routes',
      bg: 'var(--board)',
      render: () => (
        <>
          <div className="kicker rise" style={{ color: 'var(--amber)', letterSpacing: '0.2em' }}>Your top routes</div>
          <div style={{ display: 'grid', gap: 14 }}>
            {s.topRoutes.slice(0, 5).map((r, i) => (
              <div key={r.key} className={`rise d${Math.min(4, i + 1)}`} style={{ display: 'grid', gridTemplateColumns: '24px 1fr 44px', gap: 10, alignItems: 'center' }}>
                <span style={{ fontWeight: 800, color: 'var(--amber)', fontSize: 20 }}>{i + 1}</span>
                <BeckRoute a={r.a} b={r.b} lineA={r.lineA} lineB={r.lineB} dark />
                <span style={{ textAlign: 'right', fontWeight: 800, fontSize: 18 }}>{r.count}×</span>
              </div>
            ))}
          </div>
          <p className="rise d4 small">#1 took a typical {Math.round(s.topRoutes[0].medianMin)} minutes. You did it {s.topRoutes[0].count} times.</p>
        </>
      ),
    });
  }

  const lineInk = LIGHT_LINES.has(topLine) ? '#0b0c0c' : undefined;
  cards.push({
    id: 'personality',
    bg: topLine === 'jubilee' ? 'linear-gradient(160deg, #D3D6D9 0%, #A0A5A9 55%, #868B90 100%)' : LINES[topLine].color,
    ink: lineInk,
    render: () => (
      <>
        <div className="kicker rise">Your line personality</div>
        <div className="big rise d1" style={{ fontSize: 'clamp(40px, 12vw, 56px)' }}>{pName}</div>
        <p className="rise d2">{pBlurb}</p>
        <div className="rise d3" style={{ display: 'grid', gap: 8, marginTop: 8 }}>
          {s.lines.slice(0, 4).map((l) => (
            <div key={l.key} style={{ display: 'grid', gridTemplateColumns: '120px 1fr 36px', gap: 8, alignItems: 'center', fontSize: 14, fontWeight: 650 }}>
              <span>{LINES[l.key].name}</span>
              <span style={{ height: 10, background: lineInk ? 'rgba(0,0,0,0.15)' : 'rgba(255,255,255,0.25)' }}>
                <span style={{ display: 'block', height: '100%', width: `${(l.count / s.lines[0].count) * 100}%`, background: lineInk ?? '#fff' }} />
              </span>
              <span style={{ textAlign: 'right' }}>{l.count}</span>
            </div>
          ))}
        </div>
        <p className="rise d4 small">Lines are estimated from your start and end stations.</p>
      </>
    ),
  });

  cards.push({
    id: 'graph',
    bg: 'var(--tfl-blue)',
    render: () => (
      <>
        <div className="kicker rise">Your commit graph</div>
        <div className="big rise d1">{s.daysTravelled} days<br />on the network</div>
        <div className="rise d2" style={{ display: 'grid', gap: 10, overflow: 'hidden' }}>
          <CommuteGraph year={year} daily={s.daily} months={s.months} today={todayStr} cell={11} dark highlight={s.streak} to={`${year}-06-30`} />
          <CommuteGraph year={year} daily={s.daily} months={s.months} today={todayStr} cell={11} dark highlight={s.streak} from={`${year}-07-01`} />
        </div>
        {s.streak && <p className="rise d3">Your longest streak was <b>{s.streak.length} days in a row</b>, from {fmtDate(s.streak.start, { day: 'numeric', month: 'short' })} to {fmtDate(s.streak.end, { day: 'numeric', month: 'short' })}.</p>}
        {s.busiest && <p className="rise d4 small">Busiest day: {fmtDate(s.busiest.date, { weekday: 'long', day: 'numeric', month: 'long' })}, with {s.busiest.count} journeys.</p>}
      </>
    ),
  });

  if (s.typicalStart && s.peakDay) {
    const dayFull = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'][DAY_NAMES.indexOf(s.peakDay.key)];
    cards.push({
      id: 'rhythm',
      bg: LINES.elizabeth.color,
      render: () => (
        <>
          <div className="kicker rise">Your rhythm</div>
          <div className="big rise d1">You're a<br /><span style={{ fontSize: '1.5em' }}>{s.typicalStart!.key}</span><br />{dayFull} person</div>
          <div className="rise d2" aria-label="Journeys by hour of day" style={{ display: 'flex', alignItems: 'flex-end', gap: 2, height: 90, marginTop: 10 }}>
            {hourCounts.map((n, h) => (
              <div key={h} style={{ flex: 1, height: n ? `${Math.max(3, (n / maxHour) * 100)}%` : 0, background: n === maxHour ? 'var(--amber)' : 'rgba(255,255,255,0.75)', borderRadius: '3px 3px 0 0' }} />
            ))}
          </div>
          <div className="rise d2 small" style={{ display: 'flex', justifyContent: 'space-between' }}><span>00</span><span>06</span><span>12</span><span>18</span><span>23</span></div>
          {s.peakHour && <p className="rise d3">Rush hour, your way: {s.peakHour.count} journeys started between {s.peakHour.key}:00 and {s.peakHour.key}:59.</p>}
        </>
      ),
    });
  }

  cards.push({
    id: 'money',
    bg: 'var(--tfl-red)',
    render: () => (
      <>
        <div className="kicker rise">The damage</div>
        <div className="hero rise d1" style={{ fontSize: 'clamp(64px, 20vw, 100px)' }}><CountUp to={s.spent} format={(n) => gbp(n, 0)} /></div>
        <p className="rise d1">on fares across {covered.length} months of statements.</p>
        <div className="card-grid rise d2" style={{ marginTop: 6 }}>
          <Stat k="Avg fare" v={gbp(s.avgFare)} />
          <Stat k="Days capped" v={s.capDays} />
          <Stat k="Top-ups" v={`${s.topups.count}`} />
          <Stat k="No touch-out tax" v={gbp(s.penalties.net)} />
        </div>
        {s.season && s.season.journeys > 0 && (
          <p className="rise d3 small" style={{ opacity: 1 }}>Your season ticket covered {s.season.journeys} journeys, worth about {gbp(s.season.estValue)} at pay-as-you-go fares.</p>
        )}
        {s.penalties.refunded > 0 && <p className="rise d4 small">{gbp(s.penalties.refunded)} of penalties clawed back from TfL. 💪</p>}
        {s.penalties.outstanding > 0 && <p className="rise d4 small">Pro tip: always touch out. 🫠</p>}
      </>
    ),
  });

  cards.push({
    id: 'superlatives',
    bg: LINES.district.color,
    render: () => (
      <>
        <div className="kicker rise">Hall of fame</div>
        <div style={{ display: 'grid', gap: 14 }}>
          {s.longest && <Fame k="Longest trip" v={`${s.longest.durationMin} min`} d={`${s.longest.from} → ${s.longest.to}`} cls="d1" />}
          {s.latest && <Fame k="Latest night" v={s.latest.start} d={`${fmtDate(s.latest.date, { day: 'numeric', month: 'short' })} · ${s.latest.from ?? (s.latest.route ? `Bus ${s.latest.route}` : '')}${s.latest.to ? ` → ${s.latest.to}` : ''}`} cls="d2" />}
          {s.earliest && <Fame k="Earliest start" v={s.earliest.start} d={`${fmtDate(s.earliest.date, { day: 'numeric', month: 'short' })} · ${s.earliest.from ?? (s.earliest.route ? `Bus ${s.earliest.route}` : '')}${s.earliest.to ? ` → ${s.earliest.to}` : ''}`} cls="d3" />}
          <Fame k="Stations visited" v={String(s.stationsVisited)} d={s.busRoutes.length ? `plus ${s.busRoutes.length} bus routes` : 'and counting'} cls="d4" />
        </div>
        {s.firstJourney && <p className="rise d4 small">First journey of {year}: {fmtDate(s.firstJourney.date, { day: 'numeric', month: 'long' })}, {s.firstJourney.from ? `${s.firstJourney.from} → ${s.firstJourney.to ?? '?'}` : s.firstJourney.raw}.</p>}
      </>
    ),
  });

  cards.push({
    id: 'summary',
    bg: 'var(--tfl-deep)',
    render: () => <SummaryCard s={s} year={year} onReady={(el) => { shareEl = el; }} />,
    actions: () => (
      <button className="btn" onClick={async () => {
        if (!shareEl) return;
        const url = await toPng(shareEl, { pixelRatio: 3, cacheBust: true });
        const a = document.createElement('a');
        a.href = url;
        a.download = `oyster-wrapped-${year}.png`;
        a.click();
      }}>
        <Icon name="download" /> Download image
      </button>
    ),
  });

  return cards;
}

function Fame({ k, v, d, cls }: { k: string; v: string; d: string; cls: string }) {
  return (
    <div className={`rise ${cls}`} style={{ borderTop: '2px solid rgba(255,255,255,0.4)', paddingTop: 10 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 }}>
        <span className="k" style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', opacity: 0.85 }}>{k}</span>
        <span style={{ fontSize: 28, fontWeight: 800 }}>{v}</span>
      </div>
      <div style={{ fontSize: 14, opacity: 0.9 }}>{d}</div>
    </div>
  );
}
