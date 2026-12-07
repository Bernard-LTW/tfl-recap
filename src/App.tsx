import { useMemo, useState, type ReactNode } from 'react';
import raw from './generated/trips.json';
import { computeStats, fmtDate, gbp, monthLabel, years, type Dataset, type Stats, type YearFilter } from './lib/stats';
import { Roundel } from './components/Roundel';
import { TooltipProvider } from './components/Tooltip';
import { StatTile } from './components/StatTile';
import { MonthStrip } from './components/MonthStrip';
import { CommuteGraph, GraphLegend } from './components/CommuteGraph';
import { PunchCard } from './components/PunchCard';
import { LineBars, ModeSplit, TopRoutes, TopStations } from './components/Places';
import { BalanceLine, SpendChart } from './components/Money';
import { JourneyLog } from './components/JourneyLog';
import { Stories } from './wrapped/Stories';
import { Icon, type IconName } from './components/Icon';

const data = raw as unknown as Dataset;
const TODAY = new Date();
const TODAY_STR = `${TODAY.getFullYear()}-${String(TODAY.getMonth() + 1).padStart(2, '0')}-${String(TODAY.getDate()).padStart(2, '0')}`;

export const hm = (min: number) => `${Math.floor(min / 60)}h ${min % 60}m`;

export function coverageText(s: Stats) {
  const missing = s.months.filter((m) => m.status === 'missing');
  const current = s.months.find((m) => m.status === 'current');
  if (!missing.length) return `All ${s.coverage.total} months covered${current ? ` · ${monthLabel(current.key)} in progress` : ''}`;
  return `Statements for ${s.coverage.covered} of ${s.coverage.total} months`;
}

export function missingList(s: Stats) {
  const missing = s.months.filter((m) => m.status === 'missing');
  const multiYear = new Set(missing.map((m) => m.key.slice(0, 4))).size > 1;
  return missing.map((m) => (multiYear ? `${monthLabel(m.key)} '${m.key.slice(2, 4)}` : monthLabel(m.key)));
}

function Section({ n, title, icon, meta, children }: { n: string; title: string; icon: IconName; meta?: ReactNode; children: ReactNode }) {
  return (
    <section aria-labelledby={`s-${n}`}>
      <h2 className="board" id={`s-${n}`}>
        <span className="title"><span className="num">{n}</span><Icon name={icon} />{title}</span>
        {meta && <span className="meta">{meta}</span>}
      </h2>
      <div className="grid" style={{ marginTop: 16 }}>{children}</div>
    </section>
  );
}

export function App() {
  const allYears = useMemo(() => years(data), []);
  const [filter, setFilter] = useState<YearFilter>(allYears[allYears.length - 1]);
  const [storiesOpen, setStoriesOpen] = useState(false);
  const s = useMemo(() => computeStats(data, filter, TODAY), [filter]);
  const wrappedYear = filter === 'all' ? allYears[allYears.length - 1] : filter;
  const graphYears = filter === 'all' ? allYears : [filter];
  const missing = missingList(s);
  const current = s.months.find((m) => m.status === 'current');
  const showSeason = s.season && s.season.journeys > 0;

  return (
    <TooltipProvider>
      <header className="masthead">
        <div className="masthead-inner">
          <div className="brand">
            <Roundel size={44} title="TfL roundel" />
            <h1>Oyster Recap <span>· {fmtDate(data.rows[0].date, { month: 'short', year: 'numeric' })} – {fmtDate(data.rows[data.rows.length - 1].date, { month: 'short', year: 'numeric' })}</span></h1>
          </div>
          <div className="masthead-row">
            <nav className="year-tabs" aria-label="Year">
              {(['all', ...allYears] as YearFilter[]).map((y) => (
                <button key={y} aria-pressed={filter === y} onClick={() => setFilter(y)}>{y === 'all' ? 'All time' : y}</button>
              ))}
            </nav>
            <button className="btn red wrapped-cta" onClick={() => setStoriesOpen(true)}>
              <Icon name="play" /> Play your {wrappedYear} Wrapped
            </button>
          </div>
        </div>
        <div style={{ background: 'var(--masthead-deep)', padding: '0 var(--gutter)', margin: '0 calc(-1 * var(--gutter))' }}>
          <div className="masthead-inner coverage">
            <span className={`chip ${missing.length ? 'warn' : ''}`}>{coverageText(s)}</span>
            <div style={{ overflowX: 'auto', maxWidth: '100%' }}><MonthStrip months={s.months} /></div>
            {missing.length > 0 && (
              <span style={{ fontSize: 13, opacity: 0.85 }}>
                Missing: {missing.join(', ')}{current ? ` · ${monthLabel(current.key)} in progress` : ''}
              </span>
            )}
          </div>
        </div>
      </header>

      <main>
        <Section n="01" icon="bar-chart" title="Overview" meta={filter === 'all' ? 'All time' : `${filter}`}>
          <StatTile icon="train" label="Journeys" value={s.counts.journeys.toLocaleString('en-GB')} hint={`${s.counts.rail} rail · ${s.counts.bus} bus${s.counts.incomplete ? ` · ${s.counts.incomplete} incomplete` : ''}`} />
          <StatTile icon="coins" label="Spent on fares" value={gbp(s.spent, 0)} hint={s.refunds ? `${gbp(s.refunds)} refunded` : 'No refunds'} accent="var(--tfl-red)" />
          <StatTile icon="ticket" label="Average fare" value={gbp(s.avgFare)} hint="per journey, incl. capped & free" />
          <StatTile icon="calendar" label="Days travelled" value={s.daysTravelled} hint={s.busiest ? `Busiest: ${fmtDate(s.busiest.date, { day: 'numeric', month: 'short' })} (${s.busiest.count} trips)` : undefined} />
          <StatTile icon="clock" label="Time in transit" value={hm(s.minutes)} hint={`≈ ${(s.minutes / 1440).toFixed(1)} days, tap-in to tap-out`} accent="var(--seq-3)" />
          <StatTile icon="gauge" label="Daily cap hit" value={s.capDays} hint={s.capDays === 1 ? 'day' : 'days — the rest was free'} accent="#A0A5A9" />
          <StatTile icon="pin" label="Stations visited" value={s.stationsVisited} hint={s.topStations[0] ? `Home: ${s.topStations[0].name}` : undefined} accent="#00782A" />
          <StatTile icon="flame" label="Longest streak" value={s.streak ? `${s.streak.length} days` : '—'} hint={s.streak ? `${fmtDate(s.streak.start, { day: 'numeric', month: 'short' })} – ${fmtDate(s.streak.end, { day: 'numeric', month: 'short', year: 'numeric' })}` : undefined} accent="#EE7C0E" />
        </Section>

        <Section n="02" icon="commit-grid" title="Commute graph" meta="journeys per day">
          <div className="tile span-12">
            <div className="graph-wrap" style={{ display: 'grid', gap: 18 }}>
              {graphYears.map((y) => {
                const ys = filter === 'all' ? computeStats(data, y, TODAY) : s;
                return (
                  <div key={y}>
                    {filter === 'all' && <h3 style={{ marginBottom: 8 }}>{y}</h3>}
                    <CommuteGraph year={y} daily={ys.daily} months={ys.months} today={TODAY_STR} highlight={s.streak} />
                  </div>
                );
              })}
            </div>
            <GraphLegend />
            <div className="facts">
              <span>Travelled on <strong>{s.daysTravelled}</strong> days</span>
              {s.streak && <span>Longest streak <strong>{s.streak.length} days</strong></span>}
              {s.busiest && <span>Busiest day <strong>{fmtDate(s.busiest.date)}</strong> · {s.busiest.count} journeys</span>}
              {s.peakDay && <span>Favourite day <strong>{s.peakDay.key}</strong></span>}
            </div>
          </div>
        </Section>

        <Section n="03" icon="clock" title="When you travel" meta="by tap-in time">
          <div className="tile span-8">
            <h3>Punch card</h3>
            <p className="sub">Each dot's size shows how many journeys started in that hour. The day runs from 04:00 to 03:59.</p>
            <PunchCard punch={s.punch} />
          </div>
          <div className="tile span-4">
            <h3>Your rhythm</h3>
            <p className="sub">When the barriers knew you best</p>
            <ul className="money-list">
              {s.typicalStart && <li>Most common tap-in <b>{s.typicalStart.key}</b></li>}
              {s.peakHour && <li>Busiest hour <b>{s.peakHour.key}:00 ({s.peakHour.count})</b></li>}
              {s.peakDay && <li>Busiest weekday <b>{s.peakDay.key} ({s.peakDay.count})</b></li>}
              {s.earliest && <li>Earliest start <b>{s.earliest.start} · {fmtDate(s.earliest.date, { day: 'numeric', month: 'short' })}</b></li>}
              {s.latest && <li>Latest start <b>{s.latest.start} · {fmtDate(s.latest.date, { day: 'numeric', month: 'short' })}</b></li>}
              {s.longest && <li>Longest trip <b>{s.longest.durationMin} min</b></li>}
            </ul>
            {s.longest && <p className="note">{s.longest.from} → {s.longest.to}, {fmtDate(s.longest.date)}</p>}
          </div>
        </Section>

        <Section n="04" icon="pin" title="Where you go" meta={`${s.stationsVisited} stations`}>
          <div className="tile span-6">
            <h3>Top stations</h3>
            <p className="sub">Taps in and out</p>
            <TopStations stations={s.topStations} />
          </div>
          <div className="tile span-6">
            <h3>Top routes</h3>
            <p className="sub">Both directions combined; lines estimated from stations</p>
            <TopRoutes routes={s.topRoutes} />
          </div>
          <div className="tile span-6">
            <h3>Lines</h3>
            <p className="sub">Journeys that touched each line, estimated from your start and end stations</p>
            <LineBars lines={s.lines} />
          </div>
          <div className="tile span-6">
            <h3>How you get around</h3>
            <p className="sub">Journeys by mode</p>
            <ModeSplit modes={s.modes} />
            {s.busRoutes.length > 0 && (
              <>
                <h3 style={{ marginTop: 22 }}>Bus routes</h3>
                <div className="pillrow" style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                  {s.busRoutes.map((b) => (
                    <span key={b.key} className="badge" style={{ background: 'var(--tfl-red)', color: '#fff', fontSize: 13 }}>{b.key} <span style={{ opacity: 0.75, marginLeft: 6 }}>×{b.count}</span></span>
                  ))}
                </div>
              </>
            )}
          </div>
        </Section>

        <Section n="05" icon="coins" title="Money" meta={`${gbp(s.spent)} on fares`}>
          <div className="tile span-8">
            <h3>Spend by month</h3>
            <p className="sub">Hatched bars are months with no statement, so the real spend is unknown. They are not £0.</p>
            <SpendChart months={s.months} />
          </div>
          <div className="tile span-4">
            <h3>The ledger</h3>
            <p className="sub">Everything that touched your balance</p>
            <ul className="money-list">
              <li>Fares <b>{gbp(s.spent)}</b></li>
              <li>Refunds & adjustments <b>{gbp(s.refunds)}</b></li>
              <li>Net cost <b>{gbp(s.spent - s.refunds)}</b></li>
              <li>Top-ups <b>{s.topups.count} · {gbp(s.topups.total)}</b></li>
              <li>Days capped <b>{s.capDays}</b></li>
              <li style={{ color: s.penalties.net > 0 ? 'var(--tfl-red)' : undefined }}>Incomplete-journey penalties <b>{s.penalties.items.length} · {gbp(s.penalties.total)}{s.penalties.refunded > 0 ? ` (${gbp(s.penalties.refunded)} back)` : ''}</b></li>
            </ul>
            {showSeason && (
              <p className="note">
                <strong style={{ color: 'var(--ink)' }}>Season ticket</strong> bought {fmtDate(s.season!.boughtOn)}. It covered {s.season!.journeys} journeys, worth about <strong style={{ color: 'var(--ink)' }}>{gbp(s.season!.estValue)}</strong> at your usual pay-as-you-go fares. The ticket price isn't on the statement.
              </p>
            )}
          </div>
          <div className="tile span-8">
            <h3>Balance over time</h3>
            <p className="sub">Saw-tooth drops are fares and jumps are top-ups. Hatched bands are missing months, where the line breaks.</p>
            <BalanceLine balance={s.balance} cards={data.cards} months={s.months} />
          </div>
          <div className="tile span-4">
            <h3>The [No touch-out] tax</h3>
            <p className="sub">Incomplete journeys charged at the maximum fare</p>
            {s.penalties.items.length ? (
              <>
                <ul className="money-list">
                  {s.penalties.items.map(({ row: r, refund }) => (
                    <li key={r.id} style={{ alignItems: 'flex-start' }}>
                      <span>
                        {fmtDate(r.date, { day: 'numeric', month: 'short', year: '2-digit' })} · {r.from ?? 'no touch-in'} → {r.to ?? 'no touch-out'}
                        {refund && (
                          <span style={{ display: 'block', fontSize: 12.5, color: 'var(--ink-3)' }}>
                            <Icon name="check" size={16} className="inline-icon" /> Refunded {fmtDate(refund.date, { day: 'numeric', month: 'short' })}, {refund.kind === 'adjustment' ? 'balance adjusted' : refund.raw.split(',')[0].toLowerCase()}
                          </span>
                        )}
                      </span>
                      {refund
                        ? <b style={{ color: 'var(--ink-3)', textDecoration: 'line-through' }}>{gbp(r.charge)}</b>
                        : <b style={{ color: 'var(--tfl-red)' }}>{gbp(r.charge)}</b>}
                    </li>
                  ))}
                </ul>
                <p className="note">Net cost <strong style={{ color: 'var(--ink)' }}>{gbp(s.penalties.net)}</strong> after {gbp(s.penalties.refunded)} was refunded. Refunds are matched by card, exact amount and date (within 30 days).</p>
              </>
            ) : <p className="note">None this period. Clean taps all round. 👏</p>}
          </div>
        </Section>

        <Section n="06" icon="receipt" title="Journey log" meta={`${s.rows.length} rows`}>
          <div className="tile span-12">
            <JourneyLog rows={s.rows} />
          </div>
        </Section>

        <p className="footer">Built from {data.coverage.length} Oyster statements across {data.cards.length} cards. Lines are estimated from stations, because Oyster statements don't record which line you took.</p>
      </main>

      {storiesOpen && <Stories data={data} year={wrappedYear} today={TODAY} todayStr={TODAY_STR} onClose={() => setStoriesOpen(false)} />}
    </TooltipProvider>
  );
}
