import type { Side, WireBook } from '@trading/shared';
import { colors, mono } from '../theme.js';
import { Panel } from './Panel.js';

interface DomLadderProps {
  book: WireBook | null;
  /** Called when a price level is clicked, with the implied trade side. */
  onTrade: (side: Side, price: number) => void;
}

interface RowProps {
  price: number;
  size: number;
  maxSize: number;
  tone: 'bid' | 'ask';
  onClick: () => void;
}

function LadderRow({ price, size, maxSize, tone, onClick }: RowProps): React.JSX.Element {
  const color = tone === 'bid' ? colors.buy : colors.sell;
  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        position: 'relative',
        display: 'flex',
        justifyContent: 'space-between',
        width: '100%',
        padding: '3px 8px',
        margin: 0,
        border: 'none',
        borderLeft: `2px solid ${color}`,
        background: 'transparent',
        color: colors.text,
        font: `13px ${mono}`,
        cursor: 'pointer',
        textAlign: 'left',
      }}
    >
      <span
        style={{
          position: 'absolute',
          inset: '0 auto 0 0',
          width: `${(size / maxSize) * 100}%`,
          background: color,
          opacity: 0.16,
        }}
      />
      <span style={{ position: 'relative', color }}>{price.toFixed(2)}</span>
      <span style={{ position: 'relative', color: colors.dim }}>{size}</span>
    </button>
  );
}

/** Depth-of-market ladder. Clicking a level submits a limit order there. */
export function DomLadder({ book, onTrade }: DomLadderProps): React.JSX.Element {
  const asks = book ? book.asks.slice(0, 8) : [];
  const bids = book ? book.bids.slice(0, 8) : [];
  const maxSize = Math.max(
    1,
    ...asks.map((l) => l.size),
    ...bids.map((l) => l.size),
  );
  const spread =
    book && book.asks[0] && book.bids[0]
      ? book.asks[0].price - book.bids[0].price
      : null;

  return (
    <Panel title="Order Book — DOM">
      {book === null ? (
        <div style={{ color: colors.dim }}>Waiting for market data…</div>
      ) : (
        <>
          <div style={{ color: colors.dim, fontSize: 11, marginBottom: 8 }}>
            Click an ask to BUY · a bid to SELL (limit at that price)
          </div>
          {[...asks].reverse().map((level) => (
            <LadderRow
              key={`ask-${level.price}`}
              price={level.price}
              size={level.size}
              maxSize={maxSize}
              tone="ask"
              onClick={() => onTrade('buy', level.price)}
            />
          ))}
          <div
            style={{
              padding: '5px 8px',
              font: `12px ${mono}`,
              color: colors.dim,
              textAlign: 'center',
            }}
          >
            spread {spread === null ? '—' : spread.toFixed(2)}
          </div>
          {bids.map((level) => (
            <LadderRow
              key={`bid-${level.price}`}
              price={level.price}
              size={level.size}
              maxSize={maxSize}
              tone="bid"
              onClick={() => onTrade('sell', level.price)}
            />
          ))}
        </>
      )}
    </Panel>
  );
}
