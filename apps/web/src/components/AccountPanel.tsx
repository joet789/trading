import type { WireAccount } from '@trading/shared';
import { formatSignedUsd, formatUsd } from '@trading/ui';
import { colors, mono } from '../theme.js';
import { Panel } from './Panel.js';

interface AccountPanelProps {
  account: WireAccount | null;
}

function Row({
  label,
  value,
  color,
}: {
  label: string;
  value: string;
  color?: string;
}): React.JSX.Element {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', padding: '3px 0' }}>
      <span style={{ color: colors.dim }}>{label}</span>
      <span style={{ color: color ?? colors.text, font: `13px ${mono}` }}>{value}</span>
    </div>
  );
}

/** Simulated account: cash, position, and P&L. */
export function AccountPanel({ account }: AccountPanelProps): React.JSX.Element {
  if (account === null) {
    return (
      <Panel title="Account">
        <div style={{ color: colors.dim }}>Connecting…</div>
      </Panel>
    );
  }

  const pnlColor = (n: number): string =>
    n > 0 ? colors.buy : n < 0 ? colors.sell : colors.text;
  const posColor =
    account.position > 0 ? colors.buy : account.position < 0 ? colors.sell : colors.text;

  return (
    <Panel title="Account — Paper">
      <Row label="Cash" value={formatUsd(account.cash)} />
      <Row
        label="Position"
        value={
          account.position === 0
            ? 'flat'
            : `${account.position > 0 ? '+' : ''}${account.position} @ ${account.averagePrice.toFixed(2)}`
        }
        color={posColor}
      />
      <Row
        label="Unrealized P&L"
        value={formatSignedUsd(account.unrealizedPnl)}
        color={pnlColor(account.unrealizedPnl)}
      />
      <Row
        label="Realized P&L"
        value={formatSignedUsd(account.realizedPnl)}
        color={pnlColor(account.realizedPnl)}
      />
      <div style={{ height: 1, background: colors.border, margin: '6px 0' }} />
      <Row label="Equity" value={formatUsd(account.equity)} />
    </Panel>
  );
}
