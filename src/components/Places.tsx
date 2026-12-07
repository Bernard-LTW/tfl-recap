import { LINES, MODE_COLOR, MODE_LABEL, type LineId } from '../lib/lines';
import type { Mode } from '../lib/parse';
import type { Stats } from '../lib/stats';
import { useTip } from './Tooltip';

/** Ranked stations drawn as station-name boards. */
export function TopStations({ stations, limit = 8 }: { stations: Stats['topStations']; limit?: number }) {
  const max = stations[0]?.count ?? 1;
  return (
    <div className="signs">
      {stations.slice(0, limit).map((s) => {
        const pct = (s.count / max) * 100;
        const inside = pct > 45;
        return (
          <div className="sign" key={s.name}>
            <div className="sign-bar" aria-label={`${s.name}: ${s.count} taps`}>
              <div className="fill" style={{ width: `${pct}%`, background: inside ? 'var(--tfl-blue)' : 'var(--seq-2)' }} />
              <div className={`lbl ${inside ? '' : 'out'}`} style={inside ? undefined : { position: 'absolute', left: `calc(max(${pct}%, 34px) + 8px)` }}>
                {s.name}
              </div>
            </div>
            <span className="count tnum">{s.count}</span>
          </div>
        );
      })}
    </div>
  );
}

/** A Harry Beck style strip: two stations joined by their lines, with an interchange if they differ. */
export function BeckRoute({ a, b, lineA, lineB, dark = false }: { a: string; b: string; lineA?: LineId; lineB?: LineId; dark?: boolean }) {
  const ca = LINES[lineA ?? 'jubilee'].color;
  const cb = LINES[lineB ?? lineA ?? 'jubilee'].color;
  const same = ca === cb;
  const casing = (c: string) => (dark && c === '#000000' ? { boxShadow: '0 0 0 1.5px #fff' } : {});
  return (
    <div className={`beck ${dark ? 'dark' : ''}`} role="img" aria-label={`${a} to ${b}`}>
      <div className="beck-track">
        <span className="seg" style={{ left: 0, right: same ? 0 : '50%', background: ca, ...casing(ca) }} />
        {!same && <span className="seg" style={{ left: '50%', right: 0, background: cb, ...casing(cb) }} />}
        <span className="stop" style={{ left: 0 }} />
        {!same && <span className="stop x" style={{ left: '50%' }} />}
        <span className="stop" style={{ left: '100%' }} />
      </div>
      <div className="beck-names"><span>{a}</span><span>{b}</span></div>
    </div>
  );
}

export function TopRoutes({ routes, limit = 5 }: { routes: Stats['topRoutes']; limit?: number }) {
  const tip = useTip();
  return (
    <div className="routes">
      {routes.slice(0, limit).map((r, i) => (
        <div className="route" key={r.key} tabIndex={0}
          {...tip(<><strong>{r.a} ⇄ {r.b}</strong><br />{r.count} trips · typical {Math.round(r.medianMin)} min<br />{LINES[r.lineA ?? 'jubilee'].name}{r.lineB && r.lineB !== r.lineA ? ` + ${LINES[r.lineB].name}` : ''} (estimated)</>)}>
          <span className="rank">{i + 1}</span>
          <BeckRoute a={r.a} b={r.b} lineA={r.lineA} lineB={r.lineB} />
          <span className="rmeta"><b className="tnum">{r.count}</b>trips</span>
        </div>
      ))}
    </div>
  );
}

export function LineBars({ lines, limit = 8 }: { lines: Stats['lines']; limit?: number }) {
  const max = lines[0]?.count ?? 1;
  return (
    <div className="line-bars">
      {lines.slice(0, limit).map((l) => (
        <div className="line-row" key={l.key}>
          <span><span className="badge" style={{ background: LINES[l.key].color, color: LINES[l.key].ink }}>{LINES[l.key].name}</span></span>
          <span className="track"><span style={{ width: `${(l.count / max) * 100}%`, background: LINES[l.key].color }} /></span>
          <span className="tnum" style={{ textAlign: 'right', fontWeight: 650 }}>{l.count}</span>
        </div>
      ))}
    </div>
  );
}

/** Part-to-whole of journeys by mode: one tall segmented bar with a labelled legend. */
export function ModeSplit({ modes }: { modes: Stats['modes'] }) {
  const tip = useTip();
  const total = modes.reduce((s, m) => s + m.count, 0) || 1;
  return (
    <div>
      <div style={{ display: 'flex', gap: 2, height: 36 }} role="img" aria-label={modes.map((m) => `${MODE_LABEL[m.key as Mode]} ${m.count}`).join(', ')}>
        {modes.map((m) => (
          <div key={m.key} style={{ flex: m.count, background: MODE_COLOR[m.key as Mode], minWidth: 3 }}
            {...tip(<><strong>{MODE_LABEL[m.key as Mode]}</strong><br />{m.count} journeys · {Math.round((m.count / total) * 100)}%</>)} />
        ))}
      </div>
      <div className="legend" style={{ marginTop: 12 }}>
        {modes.map((m) => (
          <span key={m.key}><span className="sw" style={{ background: MODE_COLOR[m.key as Mode] }} /> {MODE_LABEL[m.key as Mode]} <b className="tnum">{m.count}</b> <span style={{ color: 'var(--ink-3)' }}>({Math.round((m.count / total) * 100)}%)</span></span>
        ))}
      </div>
    </div>
  );
}
