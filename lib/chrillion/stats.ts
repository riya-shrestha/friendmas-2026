// Pure ranking and percentile helpers. No database, no React.

/** Compare two keys, higher first element wins, then the next element (hidden depth). Returns <0, 0 or >0. */
export function compareKeys(a: readonly number[], b: readonly number[]): number {
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const d = (a[i] ?? 0) - (b[i] ?? 0);
    if (d !== 0) return d;
  }
  return 0;
}

/**
 * "Higher than X%": the share of the other entries that are strictly below `mine`, rounded down so the screen
 * never claims more than is true. Returns null when there are no other entries.
 */
export function higherThanPct(mine: readonly number[], others: readonly (readonly number[])[]): number | null {
  if (others.length === 0) return null;
  const below = others.filter((o) => compareKeys(mine, o) > 0).length;
  return Math.floor((100 * below) / others.length);
}

export interface Rankable {
  id: number;
  total: number;
  depth: number;
}

/** Finished players, best first: total points, then hidden depth, then who finished first (lower id). */
export function rankPlayers<T extends Rankable>(players: readonly T[]): (T & { rank: number })[] {
  return [...players]
    .sort((a, b) => b.total - a.total || b.depth - a.depth || a.id - b.id)
    .map((p, i) => ({ ...p, rank: i + 1 }));
}

export const MAX_TOTAL = 700;
export const BUCKET_WIDTH = 100;

/** Seven groups of 100 points. Group 7 holds 600 to 700. */
export function distribution(totals: readonly number[]): { from: number; to: number; count: number }[] {
  const n = MAX_TOTAL / BUCKET_WIDTH;
  const buckets = Array.from({ length: n }, (_, i) => ({
    from: i * BUCKET_WIDTH,
    to: i === n - 1 ? MAX_TOTAL : (i + 1) * BUCKET_WIDTH - 1,
    count: 0,
  }));
  for (const t of totals) buckets[Math.min(n - 1, Math.max(0, Math.floor(t / BUCKET_WIDTH)))].count++;
  return buckets;
}

export function bucketIndex(total: number): number {
  return Math.min(MAX_TOTAL / BUCKET_WIDTH - 1, Math.max(0, Math.floor(total / BUCKET_WIDTH)));
}

export function median(values: readonly number[]): number | null {
  if (!values.length) return null;
  const s = [...values].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2);
}
