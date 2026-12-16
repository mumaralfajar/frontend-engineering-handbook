// File: src/token-expiry.ts
export function isTokenExpiringSoon(
  expiresAtMs: number,
  nowMs: number,
  skewMarginMs = 30_000
): boolean {
  return expiresAtMs - nowMs <= skewMarginMs;
}
