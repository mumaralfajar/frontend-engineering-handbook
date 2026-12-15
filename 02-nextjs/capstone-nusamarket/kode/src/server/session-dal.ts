// File: src/server/session-dal.ts
import 'server-only';
import { createHmac, timingSafeEqual } from 'node:crypto';

export const NUSA_SESSION_COOKIE = 'nusamarket_session';
const DEV_SESSION_SECRET = 'nusamarket-m3-dev-secret-replace-with-env';

export interface NusaSessionClaims {
  readonly userId: string;
  readonly role: 'CUSTOMER' | 'EDITOR' | 'MERCHANT_ADMIN';
  readonly email: string;
  readonly exp: number;
}

export function signNusaSession(claims: NusaSessionClaims, secret = DEV_SESSION_SECRET): string {
  const payload = Buffer.from(JSON.stringify(claims), 'utf8').toString('base64url');
  const sig = createHmac('sha256', secret).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifyNusaSession(
  token: string | undefined,
  secret = DEV_SESSION_SECRET,
  nowMs = Date.now(),
): NusaSessionClaims | null {
  if (!token) return null;
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return null;

  const expected = createHmac('sha256', secret).update(payload).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as NusaSessionClaims;
    if (!parsed.userId || typeof parsed.exp !== 'number' || parsed.exp <= nowMs) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function requireAuthenticatedSession(token: string | undefined): Promise<NusaSessionClaims> {
  const claims = verifyNusaSession(token);
  if (!claims) {
    throw new Error('UNAUTHORIZED: sesi NusaMarket tidak valid atau kedaluwarsa.');
  }
  return claims;
}

export function maskCustomerEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!local || !domain) return '***';
  return `${local.slice(0, 2)}***@${domain}`;
}
