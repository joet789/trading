import { describe, expect, it } from 'vitest';
import type { Fill } from '@trading/shared';
import { Portfolio, applyFill, emptyPosition, unrealizedPnl } from './portfolio.js';

function fill(side: 'buy' | 'sell', quantity: number, price: number): Fill {
  return {
    orderId: '00000000-0000-0000-0000-000000000000',
    symbol: 'AAPL',
    side,
    quantity,
    price,
    filledAt: 0n,
  };
}

describe('applyFill', () => {
  it('opens a long position', () => {
    const pos = applyFill(emptyPosition('AAPL'), fill('buy', 100, 10));
    expect(pos.quantity).toBe(100);
    expect(pos.averagePrice).toBe(10);
    expect(pos.realizedPnl).toBe(0);
  });

  it('averages up when adding to a long', () => {
    let pos = applyFill(emptyPosition('AAPL'), fill('buy', 100, 10));
    pos = applyFill(pos, fill('buy', 100, 20));
    expect(pos.quantity).toBe(200);
    expect(pos.averagePrice).toBe(15);
  });

  it('realizes P&L when partially closing a long', () => {
    let pos = applyFill(emptyPosition('AAPL'), fill('buy', 100, 10));
    pos = applyFill(pos, fill('sell', 40, 12));
    expect(pos.quantity).toBe(60);
    expect(pos.averagePrice).toBe(10); // unchanged on a reduction
    expect(pos.realizedPnl).toBeCloseTo(80); // 40 * (12 - 10)
  });

  it('realizes P&L on a short that is bought back lower', () => {
    let pos = applyFill(emptyPosition('AAPL'), fill('sell', 100, 20));
    expect(pos.quantity).toBe(-100);
    pos = applyFill(pos, fill('buy', 100, 15));
    expect(pos.quantity).toBe(0);
    expect(pos.realizedPnl).toBeCloseTo(500); // 100 * (20 - 15)
  });

  it('flips through zero, opening the remainder at the fill price', () => {
    let pos = applyFill(emptyPosition('AAPL'), fill('buy', 100, 10));
    pos = applyFill(pos, fill('sell', 150, 12));
    expect(pos.quantity).toBe(-50);
    expect(pos.averagePrice).toBe(12); // fresh short at the fill price
    expect(pos.realizedPnl).toBeCloseTo(200); // 100 * (12 - 10)
  });
});

describe('unrealizedPnl', () => {
  it('is positive for a long marked above cost', () => {
    const pos = applyFill(emptyPosition('AAPL'), fill('buy', 100, 10));
    expect(unrealizedPnl(pos, 12)).toBeCloseTo(200);
  });

  it('is positive for a short marked below cost', () => {
    const pos = applyFill(emptyPosition('AAPL'), fill('sell', 100, 20));
    expect(unrealizedPnl(pos, 15)).toBeCloseTo(500);
  });
});

describe('Portfolio', () => {
  it('tracks cash and equity across a round trip', () => {
    const pf = new Portfolio(10_000);
    pf.apply(fill('buy', 100, 10)); // spend 1,000
    expect(pf.cash).toBe(9_000);
    expect(pf.equity({ AAPL: 10 })).toBe(10_000);

    pf.apply(fill('sell', 100, 12)); // receive 1,200
    expect(pf.cash).toBe(10_200);
    expect(pf.realizedPnl()).toBeCloseTo(200);
    expect(pf.openPositions()).toHaveLength(0);
  });
});
