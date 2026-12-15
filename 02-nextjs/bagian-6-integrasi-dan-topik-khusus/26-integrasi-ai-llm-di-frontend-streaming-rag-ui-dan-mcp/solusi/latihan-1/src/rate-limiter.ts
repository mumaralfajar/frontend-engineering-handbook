// File: src/rate-limiter.ts

export function checkRateLimit(
  bucket: Map<string, number[]>,
  key: string,
  limit: number,
  windowMs: number,
  now = Date.now()
): boolean {
  const validHits = (bucket.get(key) ?? []).filter((t) => now - t < windowMs);
  if (validHits.length >= limit) {
    bucket.set(key, validHits);
    return false;
  }
  validHits.push(now);
  bucket.set(key, validHits);
  return true;
}
