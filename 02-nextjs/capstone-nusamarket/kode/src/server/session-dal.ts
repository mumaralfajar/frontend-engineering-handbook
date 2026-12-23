// File: src/server/session-dal.ts
import 'server-only';
import { createHmac, timingSafeEqual } from 'node:crypto';

export const NUSA_SESSION_COOKIE = 'nusamarket_session';
const LOCAL_DEV_FALLBACK_SECRET = 'nusamarket-m3-dev-only-secret-do-not-use-in-prod';

export interface NusaSessionClaims {
  readonly userId: string;
  readonly role: 'CUSTOMER' | 'EDITOR' | 'MERCHANT_ADMIN';
  readonly email: string;
  readonly exp: number;
}

export function resolveNusaSessionSecret(explicitSecret?: string): string {
  if (explicitSecret && explicitSecret.length > 0) {
    return explicitSecret;
  }
  const envSecret = process.env.SESSION_SECRET;
  if (envSecret && envSecret.length > 0) {
    return envSecret;
  }
  const nodeEnv = process.env.NODE_ENV;
  if (nodeEnv === 'development' || nodeEnv === 'test') {
    return LOCAL_DEV_FALLBACK_SECRET;
  }
  throw new Error('SESSION_SECRET wajib dikonfigurasi di luar environment development/test.');
}

export function signNusaSession(claims: NusaSessionClaims, secret?: string): string {
  const resolved = resolveNusaSessionSecret(secret);
  const payload = Buffer.from(JSON.stringify(claims), 'utf8').toString('base64url');
  const sig = createHmac('sha256', resolved).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifyNusaSession(
  token: string | undefined,
  secret?: string,
  nowMs = Date.now(),
): NusaSessionClaims | null {
  if (!token) return null;
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return null;

  const resolved = resolveNusaSessionSecret(secret);
  const expected = createHmac('sha256', resolved).update(payload).digest('base64url');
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
