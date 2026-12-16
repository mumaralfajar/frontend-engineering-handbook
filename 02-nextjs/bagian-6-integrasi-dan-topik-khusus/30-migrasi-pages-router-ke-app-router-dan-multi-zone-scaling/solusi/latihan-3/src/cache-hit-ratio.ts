// File: src/cache-hit-ratio.ts

export function computeCdnCacheHitRatio(hits: number, misses: number): number {
  const total = hits + misses;
  if (total <= 0) return 0;
  return Math.round((hits / total) * 10000) / 100;
}
