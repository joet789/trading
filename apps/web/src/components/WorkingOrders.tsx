import type { WireOrder } from '@trading/shared';
import { colors, mono } from '../theme.js';
import { Panel } from './Panel.js';

interface WorkingOrdersProps {
  orders: WireOrder[];
  onCancel: (orderId: string) => void;
}

/** Live working orders, each with a cancel control. */
export function WorkingOrders({ orders, onCancel }: WorkingOrdersProps): React.JSX.Element {
  return (
    <Panel title={`Working Orders (${orders.length})`}>
      {orders.length === 0 ? (
        <div style={{ color: colors.dim }}>No working orders.</div>
      ) : (
        orders.map((order) => (
          <div
            key={order.id}
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: '4px 0',
              font: `12px ${mono}`,
            }}
          >
            <span style={{ color: order.side === 'buy' ? colors.buy : colors.sell }}>
              {order.side.toUpperCase()} {order.quantity - order.filledQuantity}
              {order.type === 'limit' && order.limitPrice !== undefined
                ? ` @ ${order.limitPrice.toFixed(2)}`
                : ' MKT'}
            </span>
            <button
              type="button"
              onClick={() => onCancel(order.id)}
              style={{
                background: 'transparent',
                border: `1px solid ${colors.border}`,
                color: colors.dim,
                borderRadius: 4,
                cursor: 'pointer',
                fontSize: 11,
                padding: '2px 8px',
              }}
            >
              cancel
            </button>
          </div>
        ))
      )}
    </Panel>
  );
}
