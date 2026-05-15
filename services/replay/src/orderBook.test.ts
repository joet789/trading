import { describe, expect, it } from 'vitest';
import type { MboEvent } from '@trading/shared';
import { OrderBook } from './orderBook.js';

function ev(partial: Partial<MboEvent> & Pick<MboEvent, 'action'>): MboEvent {
  return { symbol: 'AAPL', timestamp: 0n, ...partial };
}

describe('OrderBook', () => {
  it('aggregates resting size at a price level', () => {
    const book = new OrderBook('AAPL');
    book.apply(ev({ action: 'add', side: 'buy', orderRef: 1n, price: 10, size: 100 }));
    book.apply(ev({ action: 'add', side: 'buy', orderRef: 2n, price: 10, size: 50 }));

    const snap = book.snapshot(1n);
    expect(snap.bids).toEqual([{ price: 10, size: 150 }]);
    expect(book.bestBid()).toBe(10);
  });

  it('removes a level once cancels drain it', () => {
    const book = new OrderBook('AAPL');
    book.apply(ev({ action: 'add', side: 'sell', orderRef: 1n, price: 11, size: 100 }));
    book.apply(ev({ action: 'cancel', orderRef: 1n }));

    expect(book.bestAsk()).toBeUndefined();
    expect(book.snapshot(1n).asks).toEqual([]);
  });

  it('treats a modify as cancel-then-add', () => {
    const book = new OrderBook('AAPL');
    book.apply(ev({ action: 'add', side: 'buy', orderRef: 1n, price: 10, size: 100 }));
    book.apply(ev({ action: 'modify', side: 'buy', orderRef: 1n, price: 9, size: 70 }));

    const snap = book.snapshot(1n);
    expect(snap.bids).toEqual([{ price: 9, size: 70 }]);
  });

  it('orders snapshot levels best-first', () => {
    const book = new OrderBook('AAPL');
    book.apply(ev({ action: 'add', side: 'buy', orderRef: 1n, price: 9, size: 10 }));
    book.apply(ev({ action: 'add', side: 'buy', orderRef: 2n, price: 10, size: 10 }));
    book.apply(ev({ action: 'add', side: 'sell', orderRef: 3n, price: 12, size: 10 }));
    book.apply(ev({ action: 'add', side: 'sell', orderRef: 4n, price: 11, size: 10 }));

    const snap = book.snapshot(1n);
    expect(snap.bids.map((l) => l.price)).toEqual([10, 9]);
    expect(snap.asks.map((l) => l.price)).toEqual([11, 12]);
  });

  it('wipes everything on a clear event', () => {
    const book = new OrderBook('AAPL');
    book.apply(ev({ action: 'add', side: 'buy', orderRef: 1n, price: 10, size: 100 }));
    book.apply(ev({ action: 'clear' }));

    expect(book.bestBid()).toBeUndefined();
  });
});
