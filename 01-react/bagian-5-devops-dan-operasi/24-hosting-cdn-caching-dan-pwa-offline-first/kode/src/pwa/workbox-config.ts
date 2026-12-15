// File: src/pwa/workbox-config.ts
export type WorkboxStrategy = 'NetworkOnly' | 'NetworkFirst' | 'StaleWhileRevalidate' | 'CacheFirst';

export interface WorkboxRouteRule {
  readonly id: string;
  readonly matchDescription: string;
  readonly strategy: WorkboxStrategy;
  readonly cacheName: string;
  readonly backgroundSyncQueue?: string;
}

export const ANTRERAPI_WORKBOX_ROUTES: readonly WorkboxRouteRule[] = [
  {
    id: 'runtime-env-never-cached',
    matchDescription: '/env.js',
    strategy: 'NetworkOnly',
    cacheName: 'none',
  },
  {
    id: 'html-navigation',
    matchDescription: 'request.mode === "navigate"',
    strategy: 'NetworkFirst',
    cacheName: 'antrerapi-pages-v1',
  },
  {
    id: 'hashed-assets',
    matchDescription: '/assets/* (JS, CSS, Font dengan content hash)',
    strategy: 'CacheFirst',
    cacheName: 'antrerapi-assets-v1',
  },
  {
    id: 'public-clinics-directory',
    matchDescription: 'GET /api/v1/public/clinics',
    strategy: 'StaleWhileRevalidate',
    cacheName: 'antrerapi-api-public-v1',
  },
  {
    id: 'checkin-mutation-queue',
    matchDescription: 'POST /api/v1/tenants/*/bookings/*/check-in',
    strategy: 'NetworkOnly',
    cacheName: 'none',
    backgroundSyncQueue: 'antrerapi-checkin-sync-v1',
  },
];
