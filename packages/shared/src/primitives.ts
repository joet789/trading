/**
 * Foundational schemas with no internal dependencies.
 *
 * Both `index.ts` and `protocol.ts` build on these. Keeping them in a leaf
 * module avoids a circular import between the domain types and the wire types.
 */
import { z } from 'zod';

/** Order side / book side. */
export const Side = z.enum(['buy', 'sell']);
export type Side = z.infer<typeof Side>;

/** One aggregated price level of an order book. */
export const BookLevel = z.object({
  price: z.number().positive(),
  size: z.number().nonnegative(),
});
export type BookLevel = z.infer<typeof BookLevel>;

/** Replay clock speed. 0 = paused; 100 = "turbo". */
export const ReplaySpeed = z.union([
  z.literal(0),
  z.literal(1),
  z.literal(2),
  z.literal(5),
  z.literal(30),
  z.literal(100),
]);
export type ReplaySpeed = z.infer<typeof ReplaySpeed>;
