/** Shared visual tokens for the trading UI — a dark terminal-style palette. */
export const colors = {
  bg: '#0d1117',
  panel: '#161b22',
  border: '#2a313c',
  text: '#c9d1d9',
  dim: '#7d8794',
  buy: '#2ebd85',
  sell: '#f6465d',
  accent: '#4c8dff',
} as const;

export const mono =
  'ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace';

/** Format a span of milliseconds as `mm:ss`. */
export function formatClock(ms: number): string {
  const total = Math.floor(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
