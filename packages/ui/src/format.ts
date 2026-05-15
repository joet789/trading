/** Display formatting helpers shared by every surface that renders money. */

const USD = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
});

/** Format a number as USD, e.g. `1234.5` -> `"$1,234.50"`. */
export function formatUsd(value: number): string {
  return USD.format(value);
}

/** Format USD with an explicit leading sign, e.g. `12.5` -> `"+$12.50"`. */
export function formatSignedUsd(value: number): string {
  return value >= 0 ? `+${USD.format(value)}` : USD.format(value);
}

/** Format a ratio as a signed percentage, e.g. `0.0123` -> `"+1.23%"`. */
export function formatSignedPct(ratio: number): string {
  const pct = (ratio * 100).toFixed(2);
  return ratio >= 0 ? `+${pct}%` : `${pct}%`;
}
