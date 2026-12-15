// File: test/cdn-pwa.test.ts
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import manifest from '../src/app/manifest';
import { GET as publicCatalogGet } from '../src/app/api/v1/public-catalog/route';
import {
  isAuthBypassRoute,
  resolveCdnCacheControl,
  resolveSwStrategy,
} from '../src/lib/pwa-cache-policy';

describe('Modul 24 — CDN Caching & PWA Offline-First', () => {
  it('mengembalikan header Cache-Control CDN yang tepat untuk katalog publik vs rute privat', async () => {
    const response = await publicCatalogGet();
    expect(response.headers.get('Cache-Control')).toBe(
      'public, s-maxage=60, stale-while-revalidate=300'
    );
    expect(resolveCdnCacheControl('/_next/static/chunks/app.js')).toBe(
      'public, max-age=31536000, immutable'
    );
    expect(resolveCdnCacheControl('/checkout/bayar')).toBe('private, no-store');
    expect(resolveCdnCacheControl('/api/auth/session')).toBe('private, no-store');
  });

  it('memastikan Service Worker selalu bypass rute autentikasi dan non-GET', () => {
    expect(isAuthBypassRoute('/api/auth/login')).toBe(true);
    expect(isAuthBypassRoute('/checkout')).toBe(true);
    expect(resolveSwStrategy('/api/auth/session', 'GET')).toBe('network-only');
    expect(resolveSwStrategy('/checkout', 'GET')).toBe('network-only');
    expect(resolveSwStrategy('/api/v1/public-catalog', 'POST')).toBe('network-only');
    expect(resolveSwStrategy('/_next/static/css/main.css', 'GET')).toBe('cache-first');
    expect(resolveSwStrategy('/produk/kopi-gayo', 'GET')).toBe('network-first');
  });

  it('menghasilkan Web App Manifest yang valid dan public/sw.js memiliki auth bypass', () => {
    const mf = manifest();
    expect(mf.name).toBe('NusaMarket Storefront');
    expect(mf.display).toBe('standalone');
    expect(mf.icons?.some((icon) => icon.sizes === '192x192')).toBe(true);

    const swText = fs.readFileSync(
      path.resolve(__dirname, '../public/sw.js'),
      'utf8'
    );
    expect(swText).toContain('/api/auth');
    expect(swText).toContain('/checkout');
    expect(swText).toContain('/offline');
  });
});
