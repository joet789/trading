/**
 * Synthetic session generator.
 *
 * Until licensed historical data is wired in (PLAN.md §2.1, §8), the replay
 * engine runs on a deterministically generated session: a random-walk mid
 * price with a re-quoted depth book and occasional trade prints. This keeps
 * the whole streaming + matching + UI slice testable today.
 */
import type { MboEvent, Side } from '@trading/shared';
import { createPrng } from './prng.js';

/** All market activity that occurs at one moment of the session. */
export interface SessionTick {
  timeMs: number;
  /** Book mutations to fold into the order book at this time. */
  mbo: MboEvent[];
  /** Trade prints (time & sales) at this time. */
  prints: { price: number; size: number; aggressor: Side }[];
}

export interface SyntheticSessionOptions {
  symbol: string;
  seed?: number;
  /** Total session length in simulated milliseconds. */
  durationMs?: number;
  /** Spacing between ticks in simulated milliseconds. */
  stepMs?: number;
  startPrice?: number;
}

const TICK_SIZE = 0.01;
const DEPTH = 8;

const round = (price: number): number =>
  Math.round(price / TICK_SIZE) * TICK_SIZE;

/** Generate a full, ordered, deterministic synthetic session. */
export function generateSession(opts: SyntheticSessionOptions): SessionTick[] {
  const { symbol } = opts;
  const seed = opts.seed ?? 0xc0ffee;
  const durationMs = opts.durationMs ?? 10 * 60 * 1000;
  const stepMs = opts.stepMs ?? 100;
  const rnd = createPrng(seed);

  let mid = opts.startPrice ?? 190;
  let orderRef = 1n;
  const ticks: SessionTick[] = [];

  for (let t = 0; t <= durationMs; t += stepMs) {
    // Random-walk the mid price, then re-quote a fresh depth book around it.
    mid = round(mid + (rnd() - 0.5) * 0.06);
    if (mid < 50) mid = 50;

    const spread = TICK_SIZE * (1 + Math.floor(rnd() * 2));
    const bestBid = round(mid - spread / 2);
    const bestAsk = round(mid + spread / 2);

    const mbo: MboEvent[] = [
      { symbol, timestamp: BigInt(t), action: 'clear' },
    ];
    for (let i = 0; i < DEPTH; i++) {
      mbo.push({
        symbol,
        timestamp: BigInt(t),
        action: 'add',
        side: 'buy',
        orderRef: orderRef++,
        price: round(bestBid - i * TICK_SIZE),
        size: 100 + Math.floor(rnd() * 9) * 100,
      });
      mbo.push({
        symbol,
        timestamp: BigInt(t),
        action: 'add',
        side: 'sell',
        orderRef: orderRef++,
        price: round(bestAsk + i * TICK_SIZE),
        size: 100 + Math.floor(rnd() * 9) * 100,
      });
    }

    const prints: SessionTick['prints'] = [];
    if (rnd() < 0.35) {
      const aggressor: Side = rnd() < 0.5 ? 'buy' : 'sell';
      prints.push({
        price: aggressor === 'buy' ? bestAsk : bestBid,
        size: 100 + Math.floor(rnd() * 10) * 100,
        aggressor,
      });
    }

    ticks.push({ timeMs: t, mbo, prints });
  }

  return ticks;
}
