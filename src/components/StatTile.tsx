import type { ReactNode } from 'react';
import { Icon, type IconName } from './Icon';

export function StatTile({ label, value, hint, accent, icon }: { label: string; value: ReactNode; hint?: ReactNode; accent?: string; icon?: IconName }) {
  return (
    <div className="stat span-3" style={accent ? { borderTopColor: accent } : undefined}>
      <div className="label">
        {icon && <Icon name={icon} size={18} accent={accent ?? 'var(--tfl-blue)'} />}
        {label}
      </div>
      <div className="value">{value}</div>
      {hint && <div className="hint">{hint}</div>}
    </div>
  );
}
