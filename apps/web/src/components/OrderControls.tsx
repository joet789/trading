import type { Side } from '@trading/shared';
import { colors, mono } from '../theme.js';
import { Panel } from './Panel.js';

interface OrderControlsProps {
  qty: number;
  onQtyChange: (qty: number) => void;
  onMarketOrder: (side: Side) => void;
}

function TradeButton({
  color,
  label,
  onClick,
}: {
  color: string;
  label: string;
  onClick: () => void;
}): React.JSX.Element {
  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        flex: 1,
        background: color,
        border: 'none',
        color: colors.bg,
        fontWeight: 700,
        padding: '10px 0',
        borderRadius: 6,
        cursor: 'pointer',
        fontSize: 13,
      }}
    >
      {label}
    </button>
  );
}

/** Quantity input plus market buy / sell. Limit orders come from the DOM. */
export function OrderControls({
  qty,
  onQtyChange,
  onMarketOrder,
}: OrderControlsProps): React.JSX.Element {
  return (
    <Panel title="Order Entry">
      <label
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 10,
          color: colors.dim,
          fontSize: 12,
        }}
      >
        Quantity
        <input
          type="number"
          min={1}
          step={100}
          value={qty}
          onChange={(e) => onQtyChange(Math.max(1, Math.floor(Number(e.target.value) || 0)))}
          style={{
            width: 96,
            background: colors.bg,
            border: `1px solid ${colors.border}`,
            color: colors.text,
            borderRadius: 4,
            padding: '5px 8px',
            font: `13px ${mono}`,
            textAlign: 'right',
          }}
        />
      </label>
      <div style={{ display: 'flex', gap: 8 }}>
        <TradeButton color={colors.buy} label={`Buy ${qty}`} onClick={() => onMarketOrder('buy')} />
        <TradeButton color={colors.sell} label={`Sell ${qty}`} onClick={() => onMarketOrder('sell')} />
      </div>
      <div style={{ color: colors.dim, fontSize: 11, marginTop: 8 }}>
        Market orders fill against the book. For a limit order, click a price in the DOM.
      </div>
    </Panel>
  );
}
