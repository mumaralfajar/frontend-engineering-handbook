// File: src/server/session-cookie.ts
import 'server-only';
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

export const SESSION_COOKIE_NAME = 'nusamarket_session';
export const REFRESH_COOKIE_NAME = 'nusamarket_refresh';
export const OAUTH_STATE_COOKIE_NAME = 'nusamarket_oauth_state';

export const DEFAULT_ALLOWED_AUTH_ORIGINS: readonly string[] = [
  'https://nusamarket.test',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
];

export interface SessionClaims {
  readonly userId: string;
  readonly role: 'CUSTOMER' | 'EDITOR' | 'MERCHANT_ADMIN';
  readonly exp: number;
}

interface OAuthTransactionRecord {
  readonly codeVerifier: string;
  readonly codeChallenge: string;
  readonly redirectUri: string;
  readonly exp: number;
}

interface RefreshTokenRecord {
  readonly userId: string;
  readonly role: SessionClaims['role'];
  readonly familyId: string;
  readonly exp: number;
}

// Simulator in-memory untuk demo offline / unit test.
// Di production, simpan transaksi OAuth & refresh token di store terdistribusi (Redis/PostgreSQL).
const oauthTransactions = new Map<string, OAuthTransactionRecord>();
const activeRefreshTokens = new Map<string, RefreshTokenRecord>();
const revokedRefreshTokens = new Map<string, string>();

const LOCAL_DEV_FALLBACK_SECRET = 'nusamarket-dev-only-secret-do-not-use-in-prod';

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

function hashToken(value: string): string {
  return createHash('sha256').update(value).digest('base64url');
}

export function safeEqualStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  return bufA.length === bufB.length && timingSafeEqual(bufA, bufB);
}

export function createPkcePair(): { codeVerifier: string; codeChallenge: string } {
  const codeVerifier = randomBytes(32).toString('base64url');
  const codeChallenge = createHash('sha256').update(codeVerifier).digest('base64url');
  return { codeVerifier, codeChallenge };
}

export function startOAuthTransaction(
  redirectUri: string,
  ttlMs = 300_000,
  nowMs = Date.now(),
): { state: string; codeVerifier: string; codeChallenge: string } {
  const state = randomBytes(24).toString('base64url');
  const { codeVerifier, codeChallenge } = createPkcePair();
  oauthTransactions.set(state, {
    codeVerifier,
    codeChallenge,
    redirectUri,
    exp: nowMs + ttlMs,
  });
  return { state, codeVerifier, codeChallenge };
}

export function consumeOAuthTransaction(
  state: string,
  nowMs = Date.now(),
): OAuthTransactionRecord | null {
  const record = oauthTransactions.get(state);
  if (!record) return null;
  oauthTransactions.delete(state);
  if (record.exp <= nowMs) return null;
  return record;
}

/**
 * SIMULASI OFFLINE pertukaran authorization code OAuth/OIDC + PKCE.
 * Di production, panggil token endpoint IdP (mis. Keycloak) via server-side HTTPS POST
 * dengan client_id, client_secret/private_key_jwt, code, code_verifier, dan redirect_uri.
 */
export function exchangeAuthorizationCode({
  code,
  codeVerifier,
  expectedCodeChallenge,
  redirectUri,
  expectedRedirectUri,
}: {
  code: string;
  codeVerifier: string;
  expectedCodeChallenge: string;
  redirectUri: string;
  expectedRedirectUri: string;
}): Pick<SessionClaims, 'userId' | 'role'> | null {
  if (!code || code.trim().length < 3) return null;
  if (redirectUri !== expectedRedirectUri) return null;
  const derivedChallenge = hashToken(codeVerifier);
  if (!safeEqualStrings(derivedChallenge, expectedCodeChallenge)) return null;
  if (code.startsWith('invalid-')) return null;
  return {
    userId: 'cust-nusa-01',
    role: 'CUSTOMER',
  };
}

export function issueRefreshToken(
  claims: Pick<SessionClaims, 'userId' | 'role'>,
  familyId = randomBytes(16).toString('base64url'),
  ttlMs = 7 * 24 * 3600_000,
  nowMs = Date.now(),
): string {
  const rawToken = randomBytes(32).toString('base64url');
  activeRefreshTokens.set(hashToken(rawToken), {
    userId: claims.userId,
    role: claims.role,
    familyId,
    exp: nowMs + ttlMs,
  });
  return rawToken;
}

export function rotateRefreshToken(
  rawToken: string | undefined,
  nowMs = Date.now(),
): { claims: SessionClaims; refreshToken: string } | null {
  if (!rawToken) return null;
  const tokenHash = hashToken(rawToken);

  const reusedFamily = revokedRefreshTokens.get(tokenHash);
  if (reusedFamily) {
    // Reuse detection: cabut seluruh token aktif di keluarga sesi yang sama.
    for (const [hash, rec] of activeRefreshTokens.entries()) {
      if (rec.familyId === reusedFamily) {
        activeRefreshTokens.delete(hash);
        revokedRefreshTokens.set(hash, reusedFamily);
      }
    }
    return null;
  }

  const record = activeRefreshTokens.get(tokenHash);
  if (!record) return null;
  activeRefreshTokens.delete(tokenHash);
  revokedRefreshTokens.set(tokenHash, record.familyId);

  if (record.exp <= nowMs) return null;

  const claims: SessionClaims = {
    userId: record.userId,
    role: record.role,
    exp: nowMs + 3600_000,
  };
  const nextRefreshToken = issueRefreshToken(claims, record.familyId, 7 * 24 * 3600_000, nowMs);
  return { claims, refreshToken: nextRefreshToken };
}

export function resetAuthStoresForTest(): void {
  oauthTransactions.clear();
  activeRefreshTokens.clear();
  revokedRefreshTokens.clear();
}

export function isAllowedAuthOrigin(
  request: Request,
  allowedOrigins: readonly string[] = DEFAULT_ALLOWED_AUTH_ORIGINS,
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

export function signSessionToken(claims: SessionClaims, secret?: string): string {
  const resolvedSecret = resolveSessionSecret(secret);
  const payload = Buffer.from(JSON.stringify(claims), 'utf8').toString('base64url');
  const sig = createHmac('sha256', resolvedSecret).update(payload).digest('base64url');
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

  const resolvedSecret = resolveSessionSecret(secret);
  const expectedSig = createHmac('sha256', resolvedSecret).update(payload).digest('base64url');
  if (!safeEqualStrings(sig, expectedSig)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as SessionClaims;
    if (!parsed.userId || typeof parsed.exp !== 'number' || parsed.exp <= nowMs) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function buildHttpOnlyCookieHeader(
  name: string,
  value: string,
  maxAgeSeconds: number,
): string {
  return `${name}=${value}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${maxAgeSeconds}`;
}

export function buildClearCookieHeader(name: string): string {
  return `${name}=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0`;
}

export function buildSessionSetCookieHeader(token: string, maxAgeSeconds = 3600): string {
  return buildHttpOnlyCookieHeader(SESSION_COOKIE_NAME, token, maxAgeSeconds);
}
