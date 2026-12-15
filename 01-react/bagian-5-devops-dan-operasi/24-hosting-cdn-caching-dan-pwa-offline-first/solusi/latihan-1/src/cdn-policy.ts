// File: src/cdn-policy.ts
export function resolveCdnCacheHeader(path: string): string {
  if (path === '/env.js') return 'no-store, no-cache, must-revalidate, max-age=0';
  if (path === '/sw.js') return 'no-cache, max-age=0, must-revalidate';
  if (path === '/' || path === '/index.html') return 'no-cache, must-revalidate';
  if (path.startsWith('/assets/')) return 'public, max-age=31536000, immutable';
  return 'public, max-age=3600, must-revalidate';
}
