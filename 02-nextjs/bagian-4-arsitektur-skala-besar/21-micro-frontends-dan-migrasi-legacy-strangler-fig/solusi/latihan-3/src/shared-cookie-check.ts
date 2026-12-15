// File: src/shared-cookie-check.ts
export function isValidSharedZoneCookie(header: string): boolean {
  return header.includes('HttpOnly') && header.includes('SameSite=Lax') && header.includes('Path=/');
}
