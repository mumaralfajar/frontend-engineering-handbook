// File: e2e/nusamarket-m4.spec.ts
import { expect, test } from '@playwright/test';

test.describe('Capstone NusaMarket — Milestone M4 PWA & CDN Cache Audit', () => {
  test('manifest.webmanifest, /sw.js, dan /offline app-shell tersedia', async ({ page, request }) => {
    const mfRes = await request.get('/manifest.webmanifest');
    expect(mfRes.status()).toBe(200);
    const mf = await mfRes.json();
    expect(mf.display).toBe('standalone');

    const swRes = await request.get('/sw.js');
    expect(swRes.status()).toBe(200);
    expect(swRes.headers()['cache-control']).toContain('no-store');

    await page.goto('/offline');
    await expect(page.getByRole('heading', { name: /Mode Offline NusaMarket/i })).toBeVisible();
  });

  test('audit header Cache-Control untuk katalog publik, health, dan checkout', async ({ request }) => {
    const catalogRes = await request.get('/api/v1/public-catalog');
    expect(catalogRes.status()).toBe(200);
    expect(catalogRes.headers()['cache-control']).toBe(
      'public, s-maxage=60, stale-while-revalidate=300'
    );

    const healthRes = await request.get('/api/health');
    expect(healthRes.status()).toBe(200);
    expect(healthRes.headers()['cache-control']).toBe('no-store');

    const checkoutRes = await request.get('/checkout');
    expect(checkoutRes.headers()['cache-control']).toContain('no-store');
  });
});
