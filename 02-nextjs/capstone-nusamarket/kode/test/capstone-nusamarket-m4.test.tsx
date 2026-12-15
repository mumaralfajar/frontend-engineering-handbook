// File: test/capstone-nusamarket-m4.test.tsx
import fs from 'node:fs';
import path from 'node:path';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { CatalogItemContract } from '@nusamarket/contracts';
import { StatusBadge } from '@nusamarket/ui';
import { formatIdr, isAvailableProduct } from '../src/entities/product/model';
import {
  ProductSummaryCard,
  filterCatalogByCategory,
} from '../src/features/catalog-filter/filter-products';
import { loadNusaMarketRuntimeConfig } from '../src/server/dal/runtime-config-dal';
import {
  isAuthBypassRoute,
  resolveCdnCacheControl,
  resolveSwStrategy,
} from '../src/lib/pwa-cache-policy';
import manifest from '../src/app/manifest';
import { GET as healthGet } from '../src/app/api/health/route';
import { GET as publicCatalogGet } from '../src/app/api/v1/public-catalog/route';

describe('Capstone NusaMarket — Milestone M4 (Arsitektur, Docker & PWA)', () => {
  const sampleItems: CatalogItemContract[] = [
    {
      id: 'nm-01',
      slug: 'kopi-gayo',
      name: 'Kopi Gayo',
      category: 'kopi',
      priceIdr: 85000,
      inStock: true,
    },
    {
      id: 'nm-02',
      slug: 'tenun-sikka',
      name: 'Tenun Sikka',
      category: 'kriyas',
      priceIdr: 420000,
      inStock: false,
    },
  ];

  it('merender komponen @nusamarket/ui dan fitur filter FSD dengan kontrak bersama', () => {
    const filtered = filterCatalogByCategory(sampleItems, 'kopi');
    expect(filtered).toHaveLength(1);
    expect(isAvailableProduct(sampleItems[0]!)).toBe(true);
    expect(formatIdr(85000)).toContain('85.000');

    render(
      <div>
        <StatusBadge tone="success">Aktif</StatusBadge>
        <ProductSummaryCard item={sampleItems[0]!} />
      </div>
    );
    expect(screen.getByText('Aktif')).toBeTruthy();
    expect(screen.getByTestId('product-card-kopi-gayo')).toBeTruthy();
  });

  it('memuat runtime config server DAL secara aman tanpa NEXT_PUBLIC_* rahasia', () => {
    const cfg = loadNusaMarketRuntimeConfig({
      APP_ENV: 'production',
      DATABASE_URL: 'postgres://db.nusamarket.test:5432/nm',
      REDIS_URL: 'redis://cache.nusamarket.test:6379',
    });
    expect(cfg.appEnv).toBe('production');
    expect(Object.isFrozen(cfg)).toBe(true);

    expect(() =>
      loadNusaMarketRuntimeConfig({ NEXT_PUBLIC_JWT_SECRET: 'bocor' })
    ).toThrow(/NEXT_PUBLIC_/);
  });

  it('memverifikasi Dockerfile standalone non-root, manifest, sw.js auth-bypass, dan Cache-Control', async () => {
    const dockerfile = fs.readFileSync(
      path.resolve(__dirname, '../Dockerfile'),
      'utf8'
    );
    expect(dockerfile).toContain('AS runner');
    expect(dockerfile).toContain('USER nextjs');
    expect(dockerfile).toContain('.next/standalone');

    const mf = manifest();
    expect(mf.display).toBe('standalone');

    const swText = fs.readFileSync(
      path.resolve(__dirname, '../public/sw.js'),
      'utf8'
    );
    expect(swText).toContain('/api/auth');
    expect(swText).toContain('/offline');

    expect(isAuthBypassRoute('/checkout/bayar')).toBe(true);
    expect(resolveSwStrategy('/api/auth/me', 'GET')).toBe('network-only');
    expect(resolveCdnCacheControl('/_next/static/app.js')).toContain('immutable');

    const healthRes = await healthGet();
    expect(healthRes.status).toBe(200);
    expect(healthRes.headers.get('Cache-Control')).toBe('no-store');

    const catalogRes = await publicCatalogGet();
    expect(catalogRes.status).toBe(200);
    expect(catalogRes.headers.get('Cache-Control')).toBe(
      'public, s-maxage=60, stale-while-revalidate=300'
    );
  });
});
