// File: src/csrf-guard.ts
import { createHash, timingSafeEqual } from 'node:crypto';

export type CookieSameSite = 'Strict' | 'Lax' | 'None';

export function buildSessionCookieHeader({
  name,
  value,
  maxAgeSeconds = 3600,
  sameSite = 'Lax',
}: {
  readonly name: string;
  readonly value: string;
  readonly maxAgeSeconds?: number;
  readonly sameSite?: CookieSameSite;
}): string {
  if (!/^[A-Za-z0-9_-]+$/.test(name)) {
    throw new TypeError('Nama cookie tidak valid.');
  }
  if (/[\r\n;\s]/.test(value) || value.length === 0) {
    throw new TypeError('Nilai cookie ilegal.');
  }
  if (!Number.isInteger(maxAgeSeconds) || maxAgeSeconds <= 0) {
    throw new RangeError('maxAgeSeconds wajib integer > 0.');
  }
  return `${name}=${value}; Path=/; Max-Age=${maxAgeSeconds}; HttpOnly; Secure; SameSite=${sameSite}`;
}

function constantTimeEquals(a: string, b: string): boolean {
  const hashA = createHash('sha256').update(a).digest();
  const hashB = createHash('sha256').update(b).digest();
  return timingSafeEqual(hashA, hashB);
}

export function verifyCsrfProtection({
  method,
  origin,
  expectedOrigin,
  secFetchSite,
  cookieToken,
  headerToken,
}: {
  readonly method: string;
  readonly origin: string | undefined;
  readonly expectedOrigin: string;
  readonly secFetchSite?: string;
  readonly cookieToken: string | undefined;
  readonly headerToken: string | undefined;
}): { readonly ok: boolean; readonly reason: string | null } {
  const upperMethod = method.toUpperCase();
  if (upperMethod === 'GET' || upperMethod === 'HEAD' || upperMethod === 'OPTIONS') {
    return { ok: true, reason: null };
  }
  if (secFetchSite === 'cross-site') {
    return { ok: false, reason: 'Ditolak karena Sec-Fetch-Site: cross-site.' };
  }
  if (origin === undefined || origin !== expectedOrigin) {
    return { ok: false, reason: 'Header Origin tidak cocok dengan expectedOrigin.' };
  }
  if (
    typeof cookieToken !== 'string' ||
    typeof headerToken !== 'string' ||
    cookieToken.length < 16 ||
    !constantTimeEquals(cookieToken, headerToken)
  ) {
    return { ok: false, reason: 'Token CSRF header tidak cocok dengan token cookie.' };
  }
  return { ok: true, reason: null };
}
