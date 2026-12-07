// Duotone icon set (see ICONS.md). SVGs are inlined so currentColor and the tone CSS apply.
const files = import.meta.glob('../icons/*.svg', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const ICONS: Record<string, string> = Object.fromEntries(
  Object.entries(files).map(([path, svg]) => [path.split('/').pop()!.replace('.svg', ''), svg]),
);

export type IconName =
  | 'play' | 'close' | 'check' | 'download' | 'bar-chart' | 'commit-grid' | 'clock' | 'pin'
  | 'coins' | 'receipt' | 'train' | 'ticket' | 'calendar' | 'gauge' | 'flame';

interface Props {
  name: IconName;
  size?: number;
  /** Paints the secondary tone in this colour instead of a tint of the line colour. */
  accent?: string;
  label?: string;
  className?: string;
}

export function Icon({ name, size = 20, accent, label, className }: Props) {
  const svg = ICONS[name].replace('width="20" height="20"', `width="${size}" height="${size}"`)
    .replace(' aria-hidden="true"', label ? ` role="img" aria-label="${label}"` : ' aria-hidden="true"');
  return (
    <span
      className={`icon ${className ?? ''}`}
      data-accent={accent ? '' : undefined}
      style={accent ? ({ '--icon-accent': accent } as React.CSSProperties) : undefined}
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
