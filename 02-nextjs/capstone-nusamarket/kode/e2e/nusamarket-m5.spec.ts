// File: e2e/nusamarket-m5.spec.ts
import { expect, test } from '@playwright/test';

test.describe('Capstone NusaMarket — Milestone M5 SEO, i18n & AI Assistant', () => {
  test('rute multilingual /id dan /en serta sitemap.xml dan robots.txt tersedia', async ({
    page,
    request,
  }) => {
    await page.goto('/id');
    await expect(page.getByRole('heading', { name: /NusaMarket/i })).toBeVisible();

    await page.goto('/en');
    await expect(page.getByRole('heading', { name: /Curated Indonesian/i })).toBeVisible();

    const sitemapRes = await request.get('/sitemap.xml');
    expect(sitemapRes.status()).toBe(200);
    expect(await sitemapRes.text()).toContain('https://nusamarket.test/id');

    const robotsRes = await request.get('/robots.txt');
    expect(robotsRes.status()).toBe(200);
    expect(await robotsRes.text()).toContain('Disallow: /checkout');
  });

  test('endpoint asisten belanja AI mengembalikan 401 tanpa sesi dan SSE saat terautentikasi', async ({
    request,
  }) => {
    const unauth = await request.post('/api/ai/assistant', {
      data: { query: 'kopi' },
    });
    expect(unauth.status()).toBe(401);

    const auth = await request.post('/api/ai/assistant', {
      headers: { 'x-session-id': 'e2e-session' },
      data: { query: 'kopi' },
    });
    expect(auth.status()).toBe(200);
    expect(await auth.text()).toContain('Kopi Arabika Gayo 250g');
  });
});
