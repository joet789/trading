/**
 * Wire protocol for the replay WebSocket.
 *
 * Distinct from the domain types in `index.ts`: timestamps here are plain
 * numbers (epoch-style milliseconds) so every payload is JSON-safe without
 * bigint handling. The replay engine maps between the two.
 */
import { z } from 'zod';
import { BookLevel, ReplaySpeed, Side } from './primitives.js';

/** A two-sided order-book snapshot pushed to the client. */
export const WireBook = z.object({
  symbol: z.string(),
  timeMs: z.number(),
  bids: z.array(BookLevel),
  asks: z.array(BookLevel),
});
export type WireBook = z.infer<typeof WireBook>;

/** A single time & sales print. */
export const WirePrint = z.object({
  timeMs: z.number(),
  price: z.number(),
  size: z.number(),
  aggressor: Side.optional(),
});
export type WirePrint = z.infer<typeof WirePrint>;

/** A fill of (part of) a user order. */
export const WireFill = z.object({
  orderId: z.string(),
  side: Side,
  quantity: z.number(),
  price: z.number(),
  timeMs: z.number(),
});
export type WireFill = z.infer<typeof WireFill>;

/** The user's simulated account state. */
export const WireAccount = z.object({
  cash: z.number(),
  position: z.number(),
  averagePrice: z.number(),
  realizedPnl: z.number(),
  unrealizedPnl: z.number(),
  equity: z.number(),
});
export type WireAccount = z.infer<typeof WireAccount>;

/** A working (not-yet-fully-filled) user order. */
export const WireOrder = z.object({
  id: z.string(),
  side: Side,
  type: z.enum(['market', 'limit']),
  quantity: z.number(),
  filledQuantity: z.number(),
  limitPrice: z.number().optional(),
});
export type WireOrder = z.infer<typeof WireOrder>;

/** Replay session metadata. */
export const WireSession = z.object({
  symbol: z.string(),
  date: z.string(),
  timeMs: z.number(),
  speed: ReplaySpeed,
  status: z.enum(['running', 'ended']),
});
export type WireSession = z.infer<typeof WireSession>;

/** Server -> client: every message the replay socket pushes. */
export const ServerEvent = z.discriminatedUnion('type', [
  z.object({ type: z.literal('book'), book: WireBook }),
  z.object({ type: z.literal('print'), print: WirePrint }),
  z.object({ type: z.literal('fill'), fill: WireFill }),
  z.object({
    type: z.literal('account'),
    account: WireAccount,
    orders: z.array(WireOrder),
  }),
  z.object({ type: z.literal('session'), session: WireSession }),
]);
export type ServerEvent = z.infer<typeof ServerEvent>;

/** Client -> server: commands the UI can issue. */
export const ClientCommand = z.discriminatedUnion('type', [
  z.object({ type: z.literal('speed'), speed: ReplaySpeed }),
  z.object({
    type: z.literal('order'),
    side: Side,
    orderType: z.enum(['market', 'limit']),
    quantity: z.number().positive(),
    limitPrice: z.number().positive().optional(),
  }),
  z.object({ type: z.literal('cancel'), orderId: z.string() }),
]);
export type ClientCommand = z.infer<typeof ClientCommand>;
