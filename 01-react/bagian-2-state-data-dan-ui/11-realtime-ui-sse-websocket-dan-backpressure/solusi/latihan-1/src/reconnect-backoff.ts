// File: src/reconnect-backoff.ts
export function computeReconnectDelayMs(
  attempt: number,
  baseMs = 500,
  maxMs = 16000,
  jitterRatio = 0,
): number {
  const exp = Math.min(maxMs, baseMs * 2 ** Math.max(0, Math.floor(attempt)));
  return Math.min(maxMs, Math.round(exp * (1 + Math.max(0, jitterRatio))));
}
