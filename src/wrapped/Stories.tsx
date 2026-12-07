import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { computeStats, type Dataset } from '../lib/stats';
import { buildCards } from './cards';
import { Icon } from '../components/Icon';

const DURATION = 7000;

interface Props {
  data: Dataset;
  year: number;
  today: Date;
  todayStr: string;
  onClose: () => void;
}

export function Stories({ data, year, today, todayStr, onClose }: Props) {
  const stats = useMemo(() => computeStats(data, year, today), [data, year, today]);
  const cards = useMemo(() => buildCards(stats, year, todayStr), [stats, year, todayStr]);
  const [index, setIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const [paused, setPaused] = useState(false);
  const frameRef = useRef<HTMLDivElement>(null);
  const pressStart = useRef(0);
  const progRef = useRef(0);
  const last = index === cards.length - 1;

  const go = useCallback((d: number) => {
    setIndex((i) => Math.min(cards.length - 1, Math.max(0, i + d)));
    progRef.current = 0;
    setProgress(0);
  }, [cards.length]);

  // Auto-advance
  useEffect(() => {
    if (paused || last) return;
    let raf = 0;
    let prev = performance.now();
    const tick = (now: number) => {
      const dt = now - prev;
      prev = now;
      progRef.current += dt / DURATION;
      if (progRef.current >= 1) { go(1); return; }
      setProgress(progRef.current);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [paused, last, go, index]);

  // Keyboard + scroll lock + focus
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); go(1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
    };
    window.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    frameRef.current?.focus();
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [go, onClose]);

  const card = cards[index];
  const tapNav = (d: number) => () => {
    if (performance.now() - pressStart.current > 300) return; // that was a hold-to-pause
    go(d);
  };

  return (
    <div className="stories-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div
        ref={frameRef}
        className="story-frame"
        role="dialog"
        aria-modal="true"
        aria-label={`${year} Wrapped, story ${index + 1} of ${cards.length}`}
        tabIndex={-1}
        style={{ background: card.bg, color: card.ink ?? '#fff' }}
        onPointerDown={() => { pressStart.current = performance.now(); setPaused(true); }}
        onPointerUp={() => setPaused(false)}
        onPointerCancel={() => setPaused(false)}
      >
        <div className="story-progress" aria-hidden>
          {cards.map((c, i) => (
            <span key={c.id} style={{ background: card.ink ? 'rgba(0,0,0,0.2)' : undefined }}>
              <i style={{ transform: `scaleX(${i < index ? 1 : i === index ? (last ? 1 : progress) : 0})`, background: card.ink ?? '#fff' }} />
            </span>
          ))}
        </div>
        <div className="story-top">
          <span>Oyster Wrapped · {year}</span>
          <button className="story-close" aria-label="Close" style={{ color: card.ink ?? '#fff', position: 'relative', zIndex: 4 }}
            onPointerDown={(e) => e.stopPropagation()} onClick={onClose}><Icon name="close" size={24} /></button>
        </div>
        <div className="story-nav">
          <button aria-label="Previous story" onClick={tapNav(-1)} />
          <button aria-label="Next story" onClick={tapNav(1)} />
        </div>
        <div className="card" key={card.id} aria-live="polite" style={{ zIndex: 1 }}>
          {card.render()}
        </div>
        {card.actions && (
          <div className="story-actions" onPointerDown={(e) => e.stopPropagation()}>{card.actions()}</div>
        )}
      </div>
    </div>
  );
}
