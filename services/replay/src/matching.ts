/**
 * Simulated matching — fills user orders against the replayed order book.
 *
 * SPIKE SIMPLIFICATION: this reads displayed liquidity but does not mutate the
 * book, so a user's trades never desync the historical replay stream. It also
 * ignores queue position — a marketable order takes liquidity immediately.
 * Phase 2 replaces this with queue-position aware matching (PLAN.md §2.4).
 */
import type { OrderBookSnapshot, Side } from '@trading/shared';

export interface WorkingOrder {
  id: string;
  side: Side;
  type: 'market' | 'limit';
  quantity: number;
  filledQuantity: number;
  /** Required for limit orders. */
  limitPrice?: number;
}

export interface MatchFill {
  orderId: string;
  side: Side;
  quantity: number;
  price: number;
}

/**
 * Match a working order against a book snapshot, returning the fills produced
 * this pass. Does not mutate the order; the caller applies `filledQuantity`.
 */
export function matchOrder(
  order: WorkingOrder,
  book: OrderBookSnapshot,
): MatchFill[] {
  const remaining = order.quantity - order.filledQuantity;
  if (remaining <= 0) return [];

  // A buy lifts the asks; a sell hits the bids.
  const levels = order.side === 'buy' ? book.asks : book.bids;
  const fills: MatchFill[] = [];
  let need = remaining;

  for (const level of levels) {
    if (need <= 0) break;

    if (order.type === 'limit' && order.limitPrice !== undefined) {
      const acceptable =
        order.side === 'buy'
          ? level.price <= order.limitPrice
          : level.price >= order.limitPrice;
      if (!acceptable) break; // levels are best-first, so nothing past here fills
    }

    const take = Math.min(need, level.size);
    if (take <= 0) continue;
    fills.push({ orderId: order.id, side: order.side, quantity: take, price: level.price });
    need -= take;
  }

  // A market order that exhausts displayed depth sweeps the remainder at the
  // worst price seen — a crude slippage model adequate for the spike.
  if (order.type === 'market' && need > 0 && fills.length > 0) {
    const worst = fills[fills.length - 1];
    if (worst !== undefined) {
      fills.push({ orderId: order.id, side: order.side, quantity: need, price: worst.price });
    }
  }

  return fills;
}
