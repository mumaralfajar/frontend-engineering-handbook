// File: src/server/auth-dal.ts
import 'server-only';
import {
  SESSION_COOKIE_NAME,
  type SessionClaims,
  verifySessionToken,
} from './session-cookie';

export function extractCookieValue(cookieHeader: string | null, name: string): string | undefined {
  if (!cookieHeader) return undefined;
  const segments = cookieHeader.split(';');
  for (const seg of segments) {
    const [k, ...rest] = seg.trim().split('=');
    if (k === name) {
      return rest.join('=');
    }
  }
  return undefined;
}

export async function requireSession(cookieHeader: string | null): Promise<SessionClaims> {
  const token = extractCookieValue(cookieHeader, SESSION_COOKIE_NAME);
  const claims = verifySessionToken(token);
  if (!claims) {
    throw new Error('UNAUTHORIZED: sesi tidak valid atau kedaluwarsa.');
  }
  return claims;
}

export async function getProtectedOrderSummary(cookieHeader: string | null): Promise<{
  readonly userId: string;
  readonly ordersCount: number;
}> {
  const claims = await requireSession(cookieHeader);
  return {
    userId: claims.userId,
    ordersCount: 2,
  };
}
