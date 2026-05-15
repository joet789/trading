/**
 * Order-book reconstruction — folds a stream of market-by-order (MBO) events
 * into a live L2 book.
 *
 * This is the performance-critical inner loop of the replay engine. It is kept
 * in plain TypeScript with simple data structures so it can later be ported
 * verbatim to Go if profiling demands it (see PLAN.md §2.3).
 */
import type { BookLevel, MboEvent, OrderBookSnapshot, Side } from '@trading/shared';

interface Resting {
  side: Side;
  price: number;
  size: number;
}

export class OrderBook {
  /** price -> aggregate resting size */
  private readonly bids = new Map<number, number>();
  private readonly asks = new Map<number, number>();
  /** orderRef -> resting order, so modify/cancel can be applied by reference */
  private readonly orders = new Map<bigint, Resting>();

  constructor(public readonly symbol: string) {}

  /** Fold a single MBO event into the book. */
  apply(event: MboEvent): void {
    switch (event.action) {
      case 'clear':
        this.bids.clear();
        this.asks.clear();
        this.orders.clear();
        return;
      case 'add':
        this.add(event);
        return;
      case 'cancel':
        this.cancel(event);
        return;
      case 'modify':
        // A modify is a cancel of the old resting state plus a fresh add.
        this.cancel(event);
        this.add(event);
        return;
      case 'trade':
        // Trades are surfaced as time & sales; in MBO they do not themselves
        // mutate the book — the matching add/cancel events do.
        return;
    }
  }

  private add(event: MboEvent): void {
    if (
      event.orderRef === undefined ||
      event.side === undefined ||
      event.price === undefined ||
      event.size === undefined
    ) {
      return;
    }
    const resting: Resting = {
      side: event.side,
      price: event.price,
      size: event.size,
    };
    this.orders.set(event.orderRef, resting);
    this.addSize(resting.side, resting.price, resting.size);
  }

  private cancel(event: MboEvent): void {
    if (event.orderRef === undefined) return;
    const resting = this.orders.get(event.orderRef);
    if (resting === undefined) return;
    this.orders.delete(event.orderRef);
    this.addSize(resting.side, resting.price, -resting.size);
  }

  private addSize(side: Side, price: number, delta: number): void {
    const levels = side === 'buy' ? this.bids : this.asks;
    const next = (levels.get(price) ?? 0) + delta;
    if (next <= 0) {
      levels.delete(price);
    } else {
      levels.set(price, next);
    }
  }

  /** Best bid / best ask, or `undefined` when that side is empty. */
  bestBid(): number | undefined {
    return this.bids.size === 0 ? undefined : Math.max(...this.bids.keys());
  }

  bestAsk(): number | undefined {
    return this.asks.size === 0 ? undefined : Math.min(...this.asks.keys());
  }

  /** Top-`depth` levels per side as an immutable snapshot. */
  snapshot(timestamp: bigint, depth = 10): OrderBookSnapshot {
    return {
      symbol: this.symbol,
      timestamp,
      bids: sortLevels(this.bids, 'desc').slice(0, depth),
      asks: sortLevels(this.asks, 'asc').slice(0, depth),
    };
  }
}

function sortLevels(
  levels: Map<number, number>,
  order: 'asc' | 'desc',
): BookLevel[] {
  const out: BookLevel[] = [...levels].map(([price, size]) => ({ price, size }));
  out.sort((a, b) => (order === 'asc' ? a.price - b.price : b.price - a.price));
  return out;
}
