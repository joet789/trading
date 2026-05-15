/**
 * @trading/sim-core — pure, framework-free simulation logic.
 *
 * The matching engine and the API both depend on this package; keeping it pure
 * makes it fast to unit-test and safe to reuse on the client for previews.
 */
export {
  Portfolio,
  applyFill,
  emptyPosition,
  unrealizedPnl,
} from './portfolio.js';
