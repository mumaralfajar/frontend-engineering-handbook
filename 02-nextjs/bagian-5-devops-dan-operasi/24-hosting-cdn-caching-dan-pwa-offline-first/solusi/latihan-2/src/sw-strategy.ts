// File: src/sw-strategy.ts

export type SwStrategy = 'network-only' | 'cache-first' | 'network-first';

export function resolveSwStrategy(pathname: string, method: string): SwStrategy {
  if (
    method.toUpperCase() !== 'GET' ||
    pathname.startsWith('/api/auth') ||
    pathname.startsWith('/checkout') ||
    pathname.startsWith('/api/private')
  ) {
    return 'network-only';
  }
  if (pathname.startsWith('/_next/static/') || pathname === '/offline') {
    return 'cache-first';
  }
  return 'network-first';
}
