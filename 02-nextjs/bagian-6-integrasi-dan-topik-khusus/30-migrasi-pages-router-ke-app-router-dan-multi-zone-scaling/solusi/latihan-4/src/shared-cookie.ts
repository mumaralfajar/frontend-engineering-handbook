// File: src/shared-cookie.ts

export function buildSharedSessionCookieHeader(
  token: string,
  domain = '.nusamarket.test'
): string {
  return `nusamarket_session=${token}; Domain=${domain}; Path=/; HttpOnly; SameSite=Lax; Secure`;
}
