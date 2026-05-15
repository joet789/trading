/**
 * @trading/shared — domain types shared across web, mobile, api, and services.
 *
 * Every cross-boundary payload is defined here as a zod schema so that runtime
 * validation and the static TypeScript type stay in lockstep.
 */
import { z } from 'zod';
import { BookLevel, ReplaySpeed, Side } from './primitives.js';

// Re-export the foundational schemas so consumers import everything from here.
export { BookLevel, ReplaySpeed, Side } from './primitives.js';

// ---------------------------------------------------------------------------
// Instruments
// ---------------------------------------------------------------------------

export const AssetClass = z.enum(['equity', 'option']);
export type AssetClass = z.infer<typeof AssetClass>;

export const Instrument = z.object({
  symbol: z.string().min(1),
  assetClass: AssetClass,
  description: z.string().optional(),
});
export type Instrument = z.infer<typeof Instrument>;

// ---------------------------------------------------------------------------
// Orders & fills
// ---------------------------------------------------------------------------

export const OrderType = z.enum([
  'market',
  'limit',
  'stop',
  'stop_limit',
  'trailing_stop',
]);
export type OrderType = z.infer<typeof OrderType>;

export const TimeInForce = z.enum(['day', 'gtc', 'ioc', 'fok']);
export type TimeInForce = z.infer<typeof TimeInForce>;

export const OrderStatus = z.enum([
  'pending',
  'open',
  'partially_filled',
  'filled',
  'cancelled',
  'rejected',
]);
export type OrderStatus = z.infer<typeof OrderStatus>;

export const Order = z.object({
  id: z.string().uuid(),
  accountId: z.string().uuid(),
  symbol: z.string().min(1),
  side: Side,
  type: OrderType,
  timeInForce: TimeInForce,
  quantity: z.number().positive(),
  /** Required for limit / stop_limit. */
  limitPrice: z.number().positive().optional(),
  /** Required for stop / stop_limit / trailing_stop. */
  stopPrice: z.number().positive().optional(),
  status: OrderStatus,
  filledQuantity: z.number().nonnegative(),
  /** Simulation clock time the order was submitted (epoch nanoseconds). */
  submittedAt: z.bigint(),
});
export type Order = z.infer<typeof Order>;

export const Fill = z.object({
  orderId: z.string().uuid(),
  symbol: z.string().min(1),
  side: Side,
  quantity: z.number().positive(),
  price: z.number().positive(),
  /** Simulation clock time of the fill (epoch nanoseconds). */
  filledAt: z.bigint(),
});
export type Fill = z.infer<typeof Fill>;

export const Position = z.object({
  symbol: z.string().min(1),
  /** Net quantity: positive = long, negative = short. */
  quantity: z.number(),
  averagePrice: z.number().nonnegative(),
  realizedPnl: z.number(),
});
export type Position = z.infer<typeof Position>;

// ---------------------------------------------------------------------------
// Market data — order book & time & sales
// ---------------------------------------------------------------------------

export const OrderBookSnapshot = z.object({
  symbol: z.string().min(1),
  /** Simulation clock time of this snapshot (epoch nanoseconds). */
  timestamp: z.bigint(),
  /** Best bid first, descending price. */
  bids: z.array(BookLevel),
  /** Best ask first, ascending price. */
  asks: z.array(BookLevel),
});
export type OrderBookSnapshot = z.infer<typeof OrderBookSnapshot>;

export const TradePrint = z.object({
  symbol: z.string().min(1),
  timestamp: z.bigint(),
  price: z.number().positive(),
  size: z.number().positive(),
  /** Aggressor side, when known. */
  aggressor: Side.optional(),
});
export type TradePrint = z.infer<typeof TradePrint>;

/**
 * A raw market-by-order event — the atomic unit the replay engine folds into
 * order-book state. Mirrors the structure of Databento MBO records.
 */
export const MboAction = z.enum(['add', 'modify', 'cancel', 'trade', 'clear']);
export type MboAction = z.infer<typeof MboAction>;

export const MboEvent = z.object({
  symbol: z.string().min(1),
  timestamp: z.bigint(),
  action: MboAction,
  side: Side.optional(),
  orderRef: z.bigint().optional(),
  price: z.number().optional(),
  size: z.number().optional(),
});
export type MboEvent = z.infer<typeof MboEvent>;

// ---------------------------------------------------------------------------
// Replay session
// ---------------------------------------------------------------------------

export const SessionPhase = z.enum([
  'pre_market',
  'regular',
  'after_hours',
  'overnight',
]);
export type SessionPhase = z.infer<typeof SessionPhase>;

export const ReplaySession = z.object({
  id: z.string().uuid(),
  userId: z.string().uuid(),
  symbol: z.string().min(1),
  /** Trading date being replayed, ISO yyyy-mm-dd. */
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  phase: SessionPhase,
  speed: ReplaySpeed,
  /** Current position of the simulation clock (epoch nanoseconds). */
  clock: z.bigint(),
});
export type ReplaySession = z.infer<typeof ReplaySession>;

// ---------------------------------------------------------------------------
// WebSocket envelope
// ---------------------------------------------------------------------------

/** Discriminated envelope for every message pushed over the replay socket. */
export const ServerMessage = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('book'), payload: OrderBookSnapshot }),
  z.object({ kind: z.literal('print'), payload: TradePrint }),
  z.object({ kind: z.literal('fill'), payload: Fill }),
  z.object({ kind: z.literal('session'), payload: ReplaySession }),
]);
export type ServerMessage = z.infer<typeof ServerMessage>;

// ---------------------------------------------------------------------------
// Wire protocol for the replay WebSocket (JSON-safe, number timestamps).
// Kept last so the re-export resolves after the schemas above are defined.
// ---------------------------------------------------------------------------

export * from './protocol.js';
