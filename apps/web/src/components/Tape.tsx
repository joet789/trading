import type { WirePrint } from '@trading/shared';
import { colors, formatClock, mono } from '../theme.js';
import { Panel } from './Panel.js';

interface TapeProps {
  prints: WirePrint[];
}

/** Time & sales — the rolling tape of trade prints. */
export function Tape({ prints }: TapeProps): React.JSX.Element {
  return (
    <Panel title="Time & Sales">
      {prints.length === 0 ? (
        <div style={{ color: colors.dim }}>No prints yet…</div>
      ) : (
        <table style={{ width: '100%', borderCollapse: 'collapse', font: `12px ${mono}` }}>
          <tbody>
            {prints.map((print, i) => {
              const color = print.aggressor === 'sell' ? colors.sell : colors.buy;
              return (
                <tr key={`${print.timeMs}-${i}`}>
                  <td style={{ color: colors.dim, padding: '2px 4px' }}>
                    {formatClock(print.timeMs)}
                  </td>
                  <td style={{ color, padding: '2px 4px', textAlign: 'right' }}>
                    {print.price.toFixed(2)}
                  </td>
                  <td style={{ color: colors.text, padding: '2px 4px', textAlign: 'right' }}>
                    {print.size}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </Panel>
  );
}
