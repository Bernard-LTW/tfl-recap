import { LINES, type LineId } from '../lib/lines';

export function LineBadge({ line }: { line: LineId }) {
  const l = LINES[line];
  return (
    <span className="badge" style={{ background: l.color, color: l.ink }}>
      {l.name}
    </span>
  );
}
