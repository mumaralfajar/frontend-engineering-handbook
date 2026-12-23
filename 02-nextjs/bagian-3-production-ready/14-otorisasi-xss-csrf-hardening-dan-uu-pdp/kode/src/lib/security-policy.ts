// File: src/lib/security-policy.ts
import { createHmac, timingSafeEqual } from 'node:crypto';

export type NusaRole = 'GUEST' | 'CUSTOMER' | 'EDITOR' | 'MERCHANT_ADMIN';

export const SESSION_COOKIE_NAME = 'nusamarket_session';

export interface SessionClaims {
  readonly userId: string;
  readonly role: NusaRole;
  readonly exp: number;
}

export interface ActorContext {
  readonly userId: string;
  readonly role: NusaRole;
}

export interface OrderRecord {
  readonly id: string;
  readonly ownerId: string;
  readonly customerEmail: string;
  readonly customerNik: string;
  readonly totalIdr: number;
}

const LOCAL_DEV_FALLBACK_SECRET = 'nusamarket-m14-dev-only-secret-do-not-use-in-prod';

export function resolveSessionSecret(explicitSecret?: string): string {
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

export function extractCookieValue(cookieHeader: string | null, name: string): string | undefined {
  if (!cookieHeader) return undefined;
  for (const segment of cookieHeader.split(';')) {
    const [key, ...rest] = segment.trim().split('=');
    if (key === name) {
      return rest.join('=');
    }
  }
  return undefined;
}

export function signSessionToken(claims: SessionClaims, secret?: string): string {
  const resolved = resolveSessionSecret(secret);
  const payload = Buffer.from(JSON.stringify(claims), 'utf8').toString('base64url');
  const sig = createHmac('sha256', resolved).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifySessionToken(
  token: string | undefined,
  secret?: string,
  nowMs = Date.now(),
): SessionClaims | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  if (!payload || !sig) return null;

  const resolved = resolveSessionSecret(secret);
  const expected = createHmac('sha256', resolved).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as SessionClaims;
    if (!parsed.userId || !parsed.role || typeof parsed.exp !== 'number' || parsed.exp <= nowMs) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function buildCspHeader(nonce: string): string {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'`,
    `style-src 'self' 'nonce-${nonce}'`,
    "img-src 'self' data: blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "frame-ancestors 'none'",
  ].join('; ');
}

export function isAllowedOrigin(
  request: Request,
  allowedOrigins: readonly string[],
): boolean {
  const origin = request.headers.get('origin');
  if (!origin) return false;
  try {
    const parsed = new URL(origin);
    return allowedOrigins.includes(parsed.origin);
  } catch {
    return false;
  }
}

export function canAccessOrder(actor: ActorContext, order: OrderRecord): boolean {
  if (actor.role === 'MERCHANT_ADMIN') return true;
  if (actor.role === 'CUSTOMER') return actor.userId === order.ownerId;
  return false;
}

export function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!local || !domain) return '***';
  const visible = local.slice(0, 2);
  return `${visible}***@${domain}`;
}

export function maskNik(nik: string): string {
  if (nik.length < 4) return '****';
  return `${'*'.repeat(nik.length - 4)}${nik.slice(-4)}`;
}
