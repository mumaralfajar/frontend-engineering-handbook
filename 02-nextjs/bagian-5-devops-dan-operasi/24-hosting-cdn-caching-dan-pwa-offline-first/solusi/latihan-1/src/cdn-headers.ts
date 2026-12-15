// File: src/cdn-headers.ts

export function resolveCdnCacheControl(pathname: string): string {
  if (
    pathname.startsWith('/api/auth') ||
    pathname.startsWith('/checkout') ||
    pathname.startsWith('/api/private')
  ) {
    return 'private, no-store';
  }
  if (pathname.startsWith('/_next/static/')) {
    return 'public, max-age=31536000, immutable';
  }
  if (pathname.startsWith('/api/v1/public-catalog')) {
    return 'public, s-maxage=60, stale-while-revalidate=300';
  }
  return 'public, s-maxage=30, stale-while-revalidate=120';
}
