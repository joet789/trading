/**
 * @trading/replay — the market replay engine.
 *
 * Reconstructs an L2 order book from market-by-order data, streams it under a
 * controllable simulation clock, and matches simulated orders against it.
 * See PLAN.md §2.
 */
export { OrderBook } from './orderBook.js';
export { ReplayClock } from './clock.js';
export { ReplaySession, type AdvanceResult, type ReplaySessionOptions } from './session.js';
export { matchOrder, type MatchFill, type WorkingOrder } from './matching.js';
export { generateSession, type SessionTick } from './syntheticSession.js';
export { createPrng } from './prng.js';
