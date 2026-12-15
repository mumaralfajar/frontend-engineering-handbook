// File: src/csp-and-csrf.ts
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

export type CookieSameSite = 'Strict' | 'Lax' | 'None';

export function generateCspNonce(): string {
  return randomBytes(16).toString('base64');
}

export function buildStrictCspHeader({
  nonce,
  enableTrustedTypes = true,
  reportUri,
}: {
  readonly nonce: string;
  readonly enableTrustedTypes?: boolean;
  readonly reportUri?: string;
}): string {
  if (!/^[A-Za-z0-9+/=]{16,}$/.test(nonce)) {
    throw new RangeError('Nonce CSP wajib string base64 minimal 16 karakter.');
  }

  const directives = [
    "default-src 'self'",
    "base-uri 'none'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'`,
    "style-src 'self'",
    "img-src 'self' https:",
    "connect-src 'self'",
  ];

  if (enableTrustedTypes) {
    directives.push("require-trusted-types-for 'script'");
  }
  if (reportUri !== undefined) {
    if (!/^\/[^\s;]*$/.test(reportUri)) {
      throw new RangeError('reportUri wajib path relatif diawali / tanpa spasi atau titik koma.');
    }
    directives.push(`report-uri ${reportUri}`);
  }

  return directives.join('; ');
}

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
    throw new TypeError('Nama cookie mengandung karakter ilegal.');
  }
  if (/[\r\n;\s]/.test(value) || value.length === 0) {
    throw new TypeError('Nilai cookie tidak boleh kosong atau mengandung spasi/newline/semicolon.');
  }
  if (!Number.isInteger(maxAgeSeconds) || maxAgeSeconds <= 0) {
    throw new RangeError('maxAgeSeconds wajib bilangan bulat > 0.');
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
    return { ok: false, reason: 'Ditolak oleh header Sec-Fetch-Site: cross-site.' };
  }
  if (origin === undefined || origin !== expectedOrigin) {
    return { ok: false, reason: 'Header Origin tidak cocok dengan origin aplikasi resmi.' };
  }
  if (
    typeof cookieToken !== 'string' ||
    typeof headerToken !== 'string' ||
    cookieToken.length < 16 ||
    !constantTimeEquals(cookieToken, headerToken)
  ) {
    return { ok: false, reason: 'Token CSRF header tidak cocok dengan cookie sesi.' };
  }

  return { ok: true, reason: null };
}
