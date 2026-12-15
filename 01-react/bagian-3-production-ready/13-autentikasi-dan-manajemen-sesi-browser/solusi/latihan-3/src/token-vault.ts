// File: src/token-vault.ts
export function createTokenVault(skewMs = 30_000) {
  let token: string | null = null;
  let expiresAtMs = 0;

  return {
    setToken(nextToken: string, ttlSeconds: number, nowMs = Date.now()) {
      token = nextToken;
      expiresAtMs = nowMs + ttlSeconds * 1000;
    },
    getValidToken(nowMs = Date.now()): string | null {
      if (!token || nowMs + skewMs >= expiresAtMs) {
        return null;
      }
      return token;
    },
    clear() {
      token = null;
      expiresAtMs = 0;
    },
  };
}
