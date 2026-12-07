# Icons

## Origin

Duotone set, asked for as "duo tone" icons. The user picked style **C (two-colour)** from three candidates, comparing them in the real UI. Round caps and joins match Allo at `ROND 100`. Line weight matches the heavy labels (620–780). The secondary tone takes the colour of the stat tile's top edge, a nod to TfL line colours.

## Rules

- **Canvas:** `viewBox="0 0 20 20"`, where 1 unit is 1px at 20px. Live area is about 2–18; circles and pins use the full 2–18, square bodies 2.5–17.5.
- **View:** straight on.
- **Construction:** stroked outlines at 1.75, with `stroke-linecap="round" stroke-linejoin="round"`. Small solids (dots r 1.1, 2×2 squares rx 0.4, hubs) are filled `currentColor`.
- **Corners:** 1.5 on containers (calendar, ticket), 2.5 on the train body, 0.75–1 on small inner rects and grid cells.
- **Tones:** primary is `currentColor`. Secondary is `class="tone"` paths, filled `currentColor` at opacity 0.32 in the file. In the app, CSS overrides them (`src/styles.css`, "Icons"): with no accent, the tint stays; inside `<Icon accent>` the tone becomes `color-mix(in srgb, accent 55%, white)` at full opacity.
- **Duo split:** the tone fills the body (or a disc behind, for close/check). The primary carries the outline and the identifying details. Tone shapes sit under opaque strokes, so they don't need to be subtracted.
- **Fillable body:** the body is one closed path with no `fill` attribute; the `<svg>` sets `fill="none"`.
- **Filled-cell icons:** `bar-chart` and `commit-grid` are filled cells only, with no strokes: primary cells solid, the rest tone. They echo the commit graph.
- **Minimum gap:** 1.5 between separate parts; 1 is acceptable only in the 3×3 commit grid.
- **No modifiers yet.**

## Pipeline

The build script outputs the finished SVGs into `src/icons/`. Run it with: `node build.mjs src/icons`.

```js
// Final duotone set (style C). 20×20 canvas; 1 unit = 1px at 20px.
import { writeFileSync } from 'node:fs';
const OUT = process.argv[2];
const W = 1.75, R = 1.5, TONE_OPACITY = 0.32;

const rr = (x, y, w, h, r) => `M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`;
const circle = (cx, cy, r) => `M${cx - r} ${cy}A${r} ${r} 0 1 0 ${cx + r} ${cy}A${r} ${r} 0 1 0 ${cx - r} ${cy}Z`;

// Shared parts
const DISC = circle(10, 10, 8);          // tone disc behind close / check
const DIAL = circle(10, 10, 7.5);        // clock face
const PIN = 'M10 18C10 18 4 12.4 4 8.2A6 6 0 0 1 16 8.2C16 12.4 10 18 10 18Z';
const COINS_SIDE = 'M4 6.5C4 7.9 6.7 9 10 9S16 7.9 16 6.5V13.5C16 14.9 13.3 16 10 16S4 14.9 4 13.5Z';

/** icon = { tone: [d], body?: d, lines: [d], solid: [d] } */
const ICONS = {
  play: { tone: ['M6.5 4.6V15.4C6.5 16.2 7.4 16.7 8.1 16.3L16.2 11C16.8 10.6 16.8 9.4 16.2 9L8.1 3.7C7.4 3.3 6.5 3.8 6.5 4.6Z'], body: 'M6.5 4.6V15.4C6.5 16.2 7.4 16.7 8.1 16.3L16.2 11C16.8 10.6 16.8 9.4 16.2 9L8.1 3.7C7.4 3.3 6.5 3.8 6.5 4.6Z' },
  close: { tone: [DISC], lines: ['M7.25 7.25 12.75 12.75', 'M12.75 7.25 7.25 12.75'] },
  check: { tone: [DISC], lines: ['M6.5 10.25 8.9 12.6 13.5 7.75'] },
  download: { tone: ['M3 12.5V15A2 2 0 0 0 5 17H15A2 2 0 0 0 17 15V12.5Z'], lines: ['M3 12.5V15A2 2 0 0 0 5 17H15A2 2 0 0 0 17 15V12.5', 'M10 3V11.5', 'M6.75 8.25 10 11.5 13.25 8.25'] },
  'bar-chart': { tone: [rr(2.5, 9.5, 4, 7.5, 1), rr(13.5, 6.5, 4, 10.5, 1)], solid: [rr(8, 3, 4, 14, 1)] },
  'commit-grid': {
    tone: [[0, 1], [1, 0], [1, 2], [2, 1], [0, 2]].map(([c, r]) => rr(2.5 + c * 5.5, 2.5 + r * 5.5, 4, 4, 1)),
    solid: [[0, 0], [1, 1], [2, 0], [2, 2]].map(([c, r]) => rr(2.5 + c * 5.5, 2.5 + r * 5.5, 4, 4, 1)),
  },
  clock: { tone: [DIAL], body: DIAL, lines: ['M10 6V10L12.75 11.75'] },
  pin: { tone: [PIN], body: PIN, lines: [circle(10, 8.2, 2)] },
  coins: { tone: [COINS_SIDE], body: 'M4 6.5V13.5C4 14.9 6.7 16 10 16S16 14.9 16 13.5V6.5', lines: ['M4 6.5C4 5.1 6.7 4 10 4S16 5.1 16 6.5 13.3 9 10 9 4 7.9 4 6.5Z', 'M4 10C4 11.4 6.7 12.5 10 12.5S16 11.4 16 10'] },
  receipt: { tone: ['M5 2.5H15V17.5L13.33 16.25 11.67 17.5 10 16.25 8.33 17.5 6.67 16.25 5 17.5Z'], body: 'M5 2.5H15V17.5L13.33 16.25 11.67 17.5 10 16.25 8.33 17.5 6.67 16.25 5 17.5Z', lines: ['M7.75 6.25H12.25', 'M7.75 9.5H12.25', 'M7.75 12.75H10.25'] },
  train: { tone: [rr(4, 2.5, 12, 12, 2.5)], body: rr(4, 2.5, 12, 12, 2.5), lines: [rr(6.5, 5, 7, 4, 0.75), 'M7 15.5 5.5 17.5', 'M13 15.5 14.5 17.5'], dots: [[7.5, 11.75], [12.5, 11.75]] },
  ticket: { tone: ['M4 5H16A1.5 1.5 0 0 1 17.5 6.5V8A2 2 0 0 0 17.5 12V13.5A1.5 1.5 0 0 1 16 15H4A1.5 1.5 0 0 1 2.5 13.5V12A2 2 0 0 0 2.5 8V6.5A1.5 1.5 0 0 1 4 5Z'], body: 'M4 5H16A1.5 1.5 0 0 1 17.5 6.5V8A2 2 0 0 0 17.5 12V13.5A1.5 1.5 0 0 1 16 15H4A1.5 1.5 0 0 1 2.5 13.5V12A2 2 0 0 0 2.5 8V6.5A1.5 1.5 0 0 1 4 5Z', lines: ['M12.5 7.5V12.5'] },
  calendar: { tone: [`M3.5 5.5A1.5 1.5 0 0 1 5 4H15A1.5 1.5 0 0 1 16.5 5.5V8.5H3.5Z`], body: rr(3.5, 4, 13, 13, R), lines: ['M3.5 8.5H16.5', 'M7 2.5V5.5', 'M13 2.5V5.5'], squares: [[6, 11], [9, 11], [12, 11], [6, 14]] },
  gauge: { tone: ['M2 14.5A8 8 0 0 1 18 14.5Z'], body: 'M2 14.5A8 8 0 0 1 18 14.5Z', lines: ['M10 14.5 14.5 9.5'], solid: [circle(10, 14.5, 1.75)] },
  flame: { tone: ['M10 18C6.4 18 4 15.6 4 12.4 4 9.2 6.5 7.6 7.4 4.6 7.6 3.9 8.4 3.7 8.9 4.2 10.6 5.9 11 7.6 10.8 9 11.6 8.6 12.2 7.8 12.4 7 12.6 6.4 13.4 6.2 13.8 6.7 15.2 8.3 16 10.3 16 12.4 16 15.6 13.6 18 10 18Z'], body: 'M10 18C6.4 18 4 15.6 4 12.4 4 9.2 6.5 7.6 7.4 4.6 7.6 3.9 8.4 3.7 8.9 4.2 10.6 5.9 11 7.6 10.8 9 11.6 8.6 12.2 7.8 12.4 7 12.6 6.4 13.4 6.2 13.8 6.7 15.2 8.3 16 10.3 16 12.4 16 15.6 13.6 18 10 18Z', solid: ['M10 16.6C8.9 16.6 8.1 15.8 8.1 14.7 8.1 13.5 9.2 12.7 10 11.5 10.8 12.7 11.9 13.5 11.9 14.7 11.9 15.8 11.1 16.6 10 16.6Z'] },
};

export function toSvg(i) {
  const p = [
    ...(i.tone ?? []).map((d) => `<path class="tone" d="${d}" fill="currentColor" opacity="${TONE_OPACITY}" stroke="none"/>`),
    ...(i.body ? [`<path d="${i.body}"/>`] : []),
    ...(i.lines ?? []).map((d) => `<path d="${d}" fill="none"/>`),
    ...(i.solid ?? []).map((d) => `<path d="${d}" fill="currentColor" stroke="none"/>`),
    ...(i.dots ?? []).map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.1" fill="currentColor" stroke="none"/>`),
    ...(i.squares ?? []).map(([x, y]) => `<rect x="${x}" y="${y}" width="2" height="2" rx=".4" fill="currentColor" stroke="none"/>`),
  ];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" stroke-width="${W}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p.join('')}</svg>\n`;
}
for (const [n, i] of Object.entries(ICONS)) writeFileSync(`${OUT}/${n}.svg`, toSvg(i));
console.log(Object.keys(ICONS).length, 'icons');
```

## Sizes

- **20px:** section headers (beside 15px caps), the Wrapped play and download buttons.
- **18px:** stat-tile labels (13px).
- **24px:** the story close button.
- **16px:** the "Refunded" note (12.5px).

These sizes are all within 1.5× of each other, so one 20-unit drawing covers them. Gaps were checked at 16px.

## Decisions

- **Lighter accent fill:** a full-strength accent (C as first previewed) made dark accents like TfL blue swallow the ink detail (train window, ticket). The accent is now mixed 55% with white.
- **No £ glyph:** letters blur at 18px. Coins are a stack seen side-on.
- **Cap and streak metaphors:** the daily cap is a gauge with the needle near maximum; the streak is a flame.
- **Roundel left out:** it's a brand mark, not part of the set.
- **Emoji kept:** the emoji in Wrapped copy (🫠 💪 👏) are tone of voice, not icons.

## Neighbors

Render new icons beside `train`, `calendar` and `pin`.
