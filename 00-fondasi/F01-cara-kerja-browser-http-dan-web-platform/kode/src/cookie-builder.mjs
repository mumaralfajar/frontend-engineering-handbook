// File: src/cookie-builder.mjs

const VALID_SAMESITE = new Set(['Strict', 'Lax', 'None']);

/**
 * Membangun nilai header Set-Cookie dengan pengamanan standar browser modern.
 */
export function buildSetCookie({
  name,
  value,
  httpOnly = true,
  secure = true,
  sameSite = 'Lax',
  path = '/',
  maxAgeSeconds,
}) {
  if (!name || !/^[A-Za-z0-9_.-]+$/.test(name)) {
    throw new Error('Nama cookie tidak valid.');
  }
  if (!VALID_SAMESITE.has(sameSite)) {
    throw new Error(`Nilai SameSite tidak dikenal: ${sameSite}`);
  }
  if (sameSite === 'None' && !secure) {
    throw new Error('Cookie dengan SameSite=None wajib memakai atribut Secure.');
  }

  const parts = [`${name}=${encodeURIComponent(value)}`, `Path=${path}`, `SameSite=${sameSite}`];
  if (typeof maxAgeSeconds === 'number' && Number.isFinite(maxAgeSeconds)) {
    parts.push(`Max-Age=${Math.trunc(maxAgeSeconds)}`);
  }
  if (httpOnly) {
    parts.push('HttpOnly');
  }
  if (secure) {
    parts.push('Secure');
  }

  return parts.join('; ');
}
