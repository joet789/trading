import { describe, expect, it } from 'vitest';
import type { OrderBookSnapshot } from '@trading/shared';
import { matchOrder, type WorkingOrder } from './matching.js';

const book: OrderBookSnapshot = {
  symbol: 'AAPL',
  timestamp: 0n,
  bids: [
    { price: 189.99, size: 200 },
    { price: 189.98, size: 500 },
  ],
  asks: [
    { price: 190.01, size: 300 },
    { price: 190.02, size: 400 },
  ],
};

function order(o: Partial<WorkingOrder> & Pick<WorkingOrder, 'side' | 'type'>): WorkingOrder {
  return { id: 'o1', quantity: 100, filledQuantity: 0, ...o };
}

describe('matchOrder', () => {
  it('fills a market buy at the best ask', () => {
    const fills = matchOrder(order({ side: 'buy', type: 'market', quantity: 100 }), book);
    expect(fills).toEqual([{ orderId: 'o1', side: 'buy', quantity: 100, price: 190.01 }]);
  });

  it('walks multiple ask levels for a large market buy', () => {
    const fills = matchOrder(order({ side: 'buy', type: 'market', quantity: 500 }), book);
    expect(fills.map((f) => [f.quantity, f.price])).toEqual([
      [300, 190.01],
      [200, 190.02],
    ]);
  });

  it('sweeps past displayed depth at the worst price for a market order', () => {
    const fills = matchOrder(order({ side: 'buy', type: 'market', quantity: 900 }), book);
    const total = fills.reduce((sum, f) => sum + f.quantity, 0);
    expect(total).toBe(900);
    expect(fills.at(-1)?.price).toBe(190.02); // remainder swept at worst level
  });

  it('does not fill a limit buy priced below the market', () => {
    const fills = matchOrder(
      order({ side: 'buy', type: 'limit', quantity: 100, limitPrice: 189.5 }),
      book,
    );
    expect(fills).toEqual([]);
  });

  it('fills a marketable limit buy only up to its limit price', () => {
    const fills = matchOrder(
      order({ side: 'buy', type: 'limit', quantity: 500, limitPrice: 190.01 }),
      book,
    );
    // Only the 190.01 level is acceptable; 190.02 is past the limit.
    expect(fills).toEqual([{ orderId: 'o1', side: 'buy', quantity: 300, price: 190.01 }]);
  });

  it('hits the bids for a sell', () => {
    const fills = matchOrder(order({ side: 'sell', type: 'market', quantity: 100 }), book);
    expect(fills).toEqual([{ orderId: 'o1', side: 'sell', quantity: 100, price: 189.99 }]);
  });
});
