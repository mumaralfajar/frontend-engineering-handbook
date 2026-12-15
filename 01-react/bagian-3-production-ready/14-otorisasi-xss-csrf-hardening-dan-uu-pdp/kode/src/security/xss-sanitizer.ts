// File: src/security/xss-sanitizer.ts
import DOMPurify from 'dompurify';

const SANITIZE_OPTIONS = {
  ALLOWED_TAGS: ['b', 'i', 'em', 'strong', 'p', 'br', 'ul', 'li'],
  ALLOWED_ATTR: [] as string[],
};

export function sanitizeCustomerNoteHtml(dirtyHtml: string): string {
  return DOMPurify.sanitize(dirtyHtml, SANITIZE_OPTIONS);
}

export function sanitizeCustomerNoteForDom(dirtyHtml: string): string | TrustedHTML {
  const hasTrustedTypes =
    typeof (globalThis as { trustedTypes?: unknown }).trustedTypes !== 'undefined';
  if (hasTrustedTypes) {
    return DOMPurify.sanitize(dirtyHtml, {
      ...SANITIZE_OPTIONS,
      RETURN_TRUSTED_TYPE: true,
    }) as unknown as TrustedHTML;
  }
  return DOMPurify.sanitize(dirtyHtml, SANITIZE_OPTIONS);
}

const NONCE_PATTERN = /^[A-Za-z0-9+/=_-]{8,}$/;

export function buildStrictCspHeader({
  nonce,
  apiOrigin,
}: {
  nonce: string;
  apiOrigin: string;
}): string {
  if (!NONCE_PATTERN.test(nonce)) {
    throw new Error('Nonce CSP tidak valid (mencegah header injection).');
  }
  const normalizedOrigin = new URL(apiOrigin).origin;
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}'`,
    `connect-src 'self' ${normalizedOrigin}`,
    "object-src 'none'",
    "base-uri 'none'",
    "frame-ancestors 'none'",
    "trusted-types dompurify",
    "require-trusted-types-for 'script'",
  ].join('; ');
}
