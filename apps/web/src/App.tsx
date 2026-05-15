import { useState } from 'react';
import type { ReplaySpeed, Side } from '@trading/shared';
import { useReplay } from './useReplay.js';
import { colors, formatClock, mono } from './theme.js';
import { DomLadder } from './components/DomLadder.js';
import { Tape } from './components/Tape.js';
import { AccountPanel } from './components/AccountPanel.js';
import { OrderControls } from './components/OrderControls.js';
import { WorkingOrders } from './components/WorkingOrders.js';

const SPEEDS: ReplaySpeed[] = [0, 1, 2, 5, 30, 100];

/**
 * The replay trading terminal: a live DOM ladder, time & sales, account, and
 * order entry — all driven by the replay WebSocket (see `useReplay`).
 */
export function App(): React.JSX.Element {
  const replay = useReplay();
  const [qty, setQty] = useState(100);

  const placeLimit = (side: Side, price: number): void =>
    replay.placeOrder(side, 'limit', qty, price);
  const placeMarket = (side: Side): void => replay.placeOrder(side, 'market', qty);

  const statusColor =
    replay.status === 'open'
      ? colors.buy
      : replay.status === 'closed'
        ? colors.sell
        : colors.dim;

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100vh',
        background: colors.bg,
        color: colors.text,
        fontFamily: 'system-ui, sans-serif',
      }}
    >
      <header
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 16,
          padding: '10px 16px',
          borderBottom: `1px solid ${colors.border}`,
        }}
      >
        <strong style={{ fontSize: 15 }}>Trading Simulator</strong>
        <span
          style={{
            fontSize: 10,
            letterSpacing: 0.6,
            color: colors.accent,
            border: `1px solid ${colors.accent}`,
            borderRadius: 4,
            padding: '2px 6px',
          }}
        >
          SIMULATED · PAPER
        </span>
        <span style={{ font: `14px ${mono}` }}>{replay.session?.symbol ?? '—'}</span>
        <span style={{ font: `14px ${mono}`, color: colors.dim }}>
          {replay.session ? formatClock(replay.session.timeMs) : '--:--'}
          {replay.session?.status === 'ended' ? ' · ended' : ''}
        </span>

        <div style={{ display: 'flex', gap: 4, marginLeft: 'auto' }}>
          {SPEEDS.map((speed) => {
            const active = replay.session?.speed === speed;
            return (
              <button
                key={speed}
                type="button"
                onClick={() => replay.setSpeed(speed)}
                style={{
                  background: active ? colors.accent : 'transparent',
                  color: active ? colors.bg : colors.dim,
                  border: `1px solid ${active ? colors.accent : colors.border}`,
                  borderRadius: 4,
                  padding: '4px 9px',
                  cursor: 'pointer',
                  font: `12px ${mono}`,
                }}
              >
                {speed === 0 ? '❚❚' : `${speed}×`}
              </button>
            );
          })}
        </div>

        <span
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            color: colors.dim,
            fontSize: 12,
          }}
        >
          <span
            style={{
              width: 8,
              height: 8,
              borderRadius: '50%',
              background: statusColor,
            }}
          />
          {replay.status}
        </span>
      </header>

      <main
        style={{
          display: 'grid',
          gridTemplateColumns: '280px 240px 1fr',
          gap: 12,
          padding: 12,
          flex: 1,
          minHeight: 0,
        }}
      >
        <DomLadder book={replay.book} onTrade={placeLimit} />
        <Tape prints={replay.tape} />
        <div
          style={{
            display: 'grid',
            gridTemplateRows: 'auto auto 1fr',
            gap: 12,
            minHeight: 0,
          }}
        >
          <AccountPanel account={replay.account} />
          <OrderControls qty={qty} onQtyChange={setQty} onMarketOrder={placeMarket} />
          <WorkingOrders orders={replay.orders} onCancel={replay.cancelOrder} />
        </div>
      </main>
    </div>
  );
}
