/**
 * Deterministic pseudo-random generator (mulberry32).
 *
 * The replay engine must be reproducible — the same seed always yields the
 * same session — so synthetic data uses this rather than `Math.random`.
 */
export function createPrng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
