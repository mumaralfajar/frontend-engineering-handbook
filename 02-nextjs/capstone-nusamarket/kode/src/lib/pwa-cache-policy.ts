// File: src/lib/pwa-cache-policy.ts

export type SwStrategy = 'network-only' | 'cache-first' | 'network-first';

const AUTH_BYPASS_PREFIXES = ['/api/auth', '/checkout', '/api/private'];

export function isAuthBypassRoute(pathname: string): boolean {
  return AUTH_BYPASS_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

export function resolveSwStrategy(pathname: string, method = 'GET'): SwStrategy {
  if (method.toUpperCase() !== 'GET' || isAuthBypassRoute(pathname)) {
    return 'network-only';
  }
  if (
    pathname.startsWith('/_next/static/') ||
    pathname.startsWith('/icons/') ||
    pathname === '/offline'
  ) {
    return 'cache-first';
  }
  return 'network-first';
}

export function resolveCdnCacheControl(pathname: string): string {
  if (isAuthBypassRoute(pathname) || pathname === '/sw.js' || pathname === '/api/health') {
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
