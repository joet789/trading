import type { ReactNode } from 'react';
import { colors } from '../theme.js';

interface PanelProps {
  title: string;
  right?: ReactNode;
  children: ReactNode;
}

/** A titled, bordered container — the building block of the trading layout. */
export function Panel({ title, right, children }: PanelProps): React.JSX.Element {
  return (
    <section
      style={{
        background: colors.panel,
        border: `1px solid ${colors.border}`,
        borderRadius: 8,
        display: 'flex',
        flexDirection: 'column',
        minHeight: 0,
        overflow: 'hidden',
      }}
    >
      <header
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          padding: '8px 12px',
          borderBottom: `1px solid ${colors.border}`,
          fontSize: 11,
          textTransform: 'uppercase',
          letterSpacing: 0.6,
          color: colors.dim,
        }}
      >
        <span>{title}</span>
        {right}
      </header>
      <div style={{ padding: 12, overflow: 'auto', flex: 1, minHeight: 0 }}>
        {children}
      </div>
    </section>
  );
}
