// File: src/canonical-redirect.ts

export function resolveCanonicalRedirect(pathname: string): string | null {
  if (pathname.length > 1 && pathname.endsWith('/')) {
    return pathname.replace(/\/+$/, '') || '/';
  }
  return null;
}
