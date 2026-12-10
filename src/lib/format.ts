/**
 * Safe numeric formatting for engineering calculator UIs.
 * Never returns "NaN" or "Infinity".
 */
export function formatNumber(value: number, maxDecimals = 3): string {
  if (!Number.isFinite(value)) return '—';
  if (Math.abs(value) === 0) return '0';
  if (Math.abs(value) < Math.pow(10, -maxDecimals)) {
    return value.toExponential(2);
  }
  return Number(value.toFixed(maxDecimals)).toString();
}

export function formatFixed(value: number, decimals = 3): string {
  if (!Number.isFinite(value)) return '—';
  return value.toFixed(decimals);
}

export function parseStrictNumber(raw: string): number {
  const trimmed = raw.trim();
  if (trimmed === '') return Number.NaN;
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : Number.NaN;
}
