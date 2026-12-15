// File: src/csp-csrf.ts
export function buildCspDirective(nonce: string, connectOrigin: string): string {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}'`,
    `connect-src 'self' ${connectOrigin}`,
    "object-src 'none'",
    "base-uri 'none'",
    "frame-ancestors 'none'",
    "require-trusted-types-for 'script'",
  ].join('; ');
}

export function attachCsrfHeader(
  headers: Record<string, string>,
  xsrfToken: string,
): Record<string, string> {
  if (!xsrfToken.trim()) {
    throw new Error('Token CSRF wajib diisi.');
  }
  return {
    ...headers,
    'X-CSRF-Token': xsrfToken,
  };
}
