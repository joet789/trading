/**
 * Position & P&L accounting — the correctness-critical core of the simulator.
 *
 * These functions are pure and exhaustively unit-tested. Quantities are signed:
 * positive = long, negative = short. Prices are per-share.
 */
import type { Fill, Position } from '@trading/shared';

/** A flat, zero-quantity position for a symbol. */
export function emptyPosition(symbol: string): Position {
  return { symbol, quantity: 0, averagePrice: 0, realizedPnl: 0 };
}

/**
 * Apply a fill to a position, returning the new position.
 *
 * Handles the three cases: opening/increasing exposure, reducing/closing, and
 * flipping through zero (close fully, then open the remainder at the fill price).
 */
export function applyFill(pos: Position, fill: Fill): Position {
  const signedQty = fill.side === 'buy' ? fill.quantity : -fill.quantity;
  const q = pos.quantity;

  let quantity = q + signedQty;
  let averagePrice = pos.averagePrice;
  let realizedPnl = pos.realizedPnl;

  if (q === 0 || Math.sign(q) === Math.sign(signedQty)) {
    // Opening or adding to the position — recompute the weighted average.
    const absExisting = Math.abs(q);
    const absIncoming = Math.abs(signedQty);
    averagePrice =
      (absExisting * averagePrice + absIncoming * fill.price) /
      (absExisting + absIncoming);
  } else {
    // Reducing, closing, or flipping — realize P&L on the closed quantity.
    const closedQty = Math.min(Math.abs(signedQty), Math.abs(q));
    const direction = Math.sign(q); // +1 long, -1 short
    realizedPnl += closedQty * (fill.price - averagePrice) * direction;

    if (quantity === 0) {
      averagePrice = 0;
    } else if (Math.sign(quantity) !== Math.sign(q)) {
      // Flipped through zero — the remainder is a fresh position.
      averagePrice = fill.price;
    }
    // Otherwise the position only shrank; averagePrice is unchanged.
  }

  return { symbol: pos.symbol, quantity, averagePrice, realizedPnl };
}

/** Mark-to-market unrealized P&L for a position at the given mark price. */
export function unrealizedPnl(pos: Position, markPrice: number): number {
  return (markPrice - pos.averagePrice) * pos.quantity;
}

/**
 * A single simulated paper-trading account: cash plus a book of positions.
 */
export class Portfolio {
  private readonly positions = new Map<string, Position>();

  constructor(public cash: number) {}

  /** Current position for a symbol (flat if none has been opened). */
  getPosition(symbol: string): Position {
    return this.positions.get(symbol) ?? emptyPosition(symbol);
  }

  /** All non-flat positions. */
  openPositions(): Position[] {
    return [...this.positions.values()].filter((p) => p.quantity !== 0);
  }

  /** Apply a fill: update the position book and adjust cash. */
  apply(fill: Fill): void {
    const next = applyFill(this.getPosition(fill.symbol), fill);
    this.positions.set(fill.symbol, next);
    const cashFlow = fill.quantity * fill.price;
    this.cash += fill.side === 'buy' ? -cashFlow : cashFlow;
  }

  /** Total realized P&L across every symbol ever traded. */
  realizedPnl(): number {
    let total = 0;
    for (const p of this.positions.values()) total += p.realizedPnl;
    return total;
  }

  /** Account equity: cash plus the marked value of all open positions. */
  equity(marks: Record<string, number>): number {
    let value = this.cash;
    for (const p of this.positions.values()) {
      const mark = marks[p.symbol];
      if (mark !== undefined) value += p.quantity * mark;
    }
    return value;
  }
}
