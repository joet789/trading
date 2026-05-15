/**
 * The replay clock — a server-authoritative simulation clock whose rate is set
 * by the user's chosen speed (0 = paused, up to 100x "turbo"). All event
 * delivery is driven off this clock so a session is deterministic and seekable.
 */
import type { ReplaySpeed } from '@trading/shared';

export class ReplayClock {
  private sim: bigint;
  private speed: ReplaySpeed = 0;

  /** @param start simulation time to start at (epoch nanoseconds) */
  constructor(start: bigint) {
    this.sim = start;
  }

  /** Current simulation time (epoch nanoseconds). */
  get time(): bigint {
    return this.sim;
  }

  get currentSpeed(): ReplaySpeed {
    return this.speed;
  }

  setSpeed(speed: ReplaySpeed): void {
    this.speed = speed;
  }

  /**
   * Advance the simulation clock by a span of real wall-clock time.
   * At speed 0 the clock is frozen; at speed 100 it runs 100x faster.
   */
  advance(wallNanos: bigint): bigint {
    this.sim += wallNanos * BigInt(this.speed);
    return this.sim;
  }

  /** Jump directly to a simulation time (the "jump-to-time" control). */
  seek(to: bigint): void {
    this.sim = to;
  }
}
