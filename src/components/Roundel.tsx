interface Props {
  size?: number;
  ring?: string;
  bar?: string;
  text?: string;
  textColor?: string;
  title?: string;
}

/** The TfL roundel: a ring crossed by a bar, optionally carrying a word. */
export function Roundel({ size = 40, ring = '#DC241F', bar = '#0019A8', text, textColor = '#fff', title }: Props) {
  const w = text ? size * 1.6 : size;
  return (
    <svg width={w} height={size} viewBox={`0 0 ${w} ${size}`} role={title ? 'img' : 'presentation'} aria-label={title}>
      <circle cx={w / 2} cy={size / 2} r={size * 0.36} fill="none" stroke={ring} strokeWidth={size * 0.2} />
      <rect x={text ? 0 : size * 0.04} y={size * 0.38} width={text ? w : size * 0.92} height={size * 0.24} fill={bar} />
      {text && (
        <text x={w / 2} y={size * 0.555} fill={textColor} fontSize={size * 0.17} fontWeight={700} textAnchor="middle" dominantBaseline="middle" letterSpacing="0.06em">
          {text.toUpperCase()}
        </text>
      )}
    </svg>
  );
}
