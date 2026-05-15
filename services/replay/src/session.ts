/**
 * ReplaySession — one user's live replay: a clock, a reconstructed book, a
 * synthetic event stream, a matching engine, and a paper portfolio.
 *
 * The WebSocket server owns one instance per connection and drives it with
 * `advanceByWall` on a fixed real-time interval.
 */
import { randomUUID } from 'node:crypto';
import { Portfolio, unrealizedPnl } from '@trading/sim-core';
import type {
  ReplaySpeed,
  Side,
  WireAccount,
  WireBook,
  WireFill,
  WireOrder,
  WirePrint,
  WireSession,
} from '@trading/shared';
import { OrderBook } from './orderBook.js';
import { ReplayClock } from './clock.js';
import { generateSession, type SessionTick } from './syntheticSession.js';
import { matchOrder, type WorkingOrder } from './matching.js';

const STARTING_CASH = 100_000;
const START_PRICE = 190;

/** Everything produced by one `advanceByWall` step, ready for the wire. */
export interface AdvanceResult {
  book: WireBook;
  prints: WirePrint[];
  fills: WireFill[];
  account: WireAccount;
  orders: WireOrder[];
  ended: boolean;
}

export interface ReplaySessionOptions {
  symbol?: string;
  date?: string;
  seed?: number;
}

export class ReplaySession {
  private readonly symbol: string;
  private readonly date: string;
  private readonly clock = new ReplayClock(0n);
  private readonly book: OrderBook;
  private readonly portfolio = new Portfolio(STARTING_CASH);
  private readonly ticks: SessionTick[];
  private cursor = 0;
  private working: WorkingOrder[] = [];
  private lastPrice = START_PRICE;
  private speed: ReplaySpeed = 1;

  constructor(opts: ReplaySessionOptions = {}) {
    this.symbol = opts.symbol ?? 'AAPL';
    this.date = opts.date ?? '2026-05-15';
    this.book = new OrderBook(this.symbol);
    this.ticks = generateSession({
      symbol: this.symbol,
      seed: opts.seed,
      startPrice: START_PRICE,
    });
    this.clock.setSpeed(this.speed);
  }

  /** Set replay speed (0 = paused .. 100 = turbo). */
  setSpeed(speed: ReplaySpeed): void {
    this.speed = speed;
    this.clock.setSpeed(speed);
  }

  /** Enqueue a user order; it is matched on the next `advanceByWall`. */
  placeOrder(
    side: Side,
    type: 'market' | 'limit',
    quantity: number,
    limitPrice?: number,
  ): string {
    const id = randomUUID();
    this.working.push({ id, side, type, quantity, filledQuantity: 0, limitPrice });
    return id;
  }

  /** Cancel a still-working order. */
  cancelOrder(orderId: string): void {
    this.working = this.working.filter((o) => o.id !== orderId);
  }

  /**
   * Advance the simulation by a span of real wall-clock time, folding any
   * elapsed market events into the book, matching working orders, and
   * returning a wire-ready snapshot of everything that changed.
   */
  advanceByWall(wallMs: number): AdvanceResult {
    this.clock.advance(BigInt(Math.round(wallMs)));
    const simMs = Number(this.clock.time);

    const prints: WirePrint[] = [];
    while (this.cursor < this.ticks.length) {
      const tick = this.ticks[this.cursor];
      if (tick === undefined || tick.timeMs > simMs) break;
      for (const event of tick.mbo) this.book.apply(event);
      for (const p of tick.prints) {
        this.lastPrice = p.price;
        prints.push({ timeMs: tick.timeMs, price: p.price, size: p.size, aggressor: p.aggressor });
      }
      this.cursor++;
    }

    // Match working orders against the freshly updated book.
    const snapshot = this.book.snapshot(this.clock.time);
    const fills: WireFill[] = [];
    const stillWorking: WorkingOrder[] = [];
    for (const order of this.working) {
      for (const m of matchOrder(order, snapshot)) {
        order.filledQuantity += m.quantity;
        this.lastPrice = m.price;
        this.portfolio.apply({
          orderId: order.id,
          symbol: this.symbol,
          side: m.side,
          quantity: m.quantity,
          price: m.price,
          filledAt: this.clock.time,
        });
        fills.push({ orderId: order.id, side: m.side, quantity: m.quantity, price: m.price, timeMs: simMs });
      }
      if (order.filledQuantity < order.quantity - 1e-9) stillWorking.push(order);
    }
    this.working = stillWorking;

    return {
      book: { symbol: this.symbol, timeMs: simMs, bids: snapshot.bids, asks: snapshot.asks },
      prints,
      fills,
      account: this.accountSnapshot(),
      orders: this.workingOrders(),
      ended: this.cursor >= this.ticks.length,
    };
  }

  /** Current account state, marked at the last traded price. */
  accountSnapshot(): WireAccount {
    const position = this.portfolio.getPosition(this.symbol);
    return {
      cash: this.portfolio.cash,
      position: position.quantity,
      averagePrice: position.averagePrice,
      realizedPnl: this.portfolio.realizedPnl(),
      unrealizedPnl: unrealizedPnl(position, this.lastPrice),
      equity: this.portfolio.equity({ [this.symbol]: this.lastPrice }),
    };
  }

  /** Working orders in wire form. */
  workingOrders(): WireOrder[] {
    return this.working.map((o) => ({
      id: o.id,
      side: o.side,
      type: o.type,
      quantity: o.quantity,
      filledQuantity: o.filledQuantity,
      limitPrice: o.limitPrice,
    }));
  }

  /** Session metadata for the wire. */
  describe(): WireSession {
    return {
      symbol: this.symbol,
      date: this.date,
      timeMs: Number(this.clock.time),
      speed: this.speed,
      status: this.cursor >= this.ticks.length ? 'ended' : 'running',
    };
  }
}
