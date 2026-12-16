// File: src/backoff.ts
export function computeReconnectDelayMs(
  attempt: number,
  baseMs = 500,
  maxDelayMs = 30000,
  jitterRatio = 0
): number {
  const raw = Math.min(maxDelayMs, baseMs * 2 ** Math.max(0, attempt));
  return Math.round(raw * (1 + jitterRatio));
}
