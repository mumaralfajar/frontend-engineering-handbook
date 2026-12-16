// File: src/nginx-cache.ts
export function resolveNginxCacheHeader(path: string): string {
  if (path === '/config.json' || path === '/index.html') {
    return 'no-store, must-revalidate';
  }
  if (/\.(js|css)$/.test(path)) {
    return 'public, max-age=31536000, immutable';
  }
  return 'public, max-age=3600';
}
