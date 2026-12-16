// File: src/ssr-render-mode.ts
export type FinCoreRenderMode = 'Prerender' | 'Server' | 'Client';

export function resolveRouteRenderMode(path: string): FinCoreRenderMode {
  if (path === '/panduan' || path === '/login') return 'Prerender';
  if (path.startsWith('/kurs-publik')) return 'Server';
  return 'Client';
}
