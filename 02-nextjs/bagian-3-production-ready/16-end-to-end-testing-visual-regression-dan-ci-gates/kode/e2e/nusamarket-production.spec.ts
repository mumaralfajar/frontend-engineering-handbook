// File: e2e/nusamarket-production.spec.ts
import { expect, test } from '@playwright/test';

test.describe('NusaMarket Production Build E2E', () => {
  test('mengembalikan HTTP 200, header proxy.ts, dan nol console/hydration error', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    const response = await page.goto('/');
    expect(response?.status()).toBe(200);
    expect(response?.headers()['x-nusamarket-proxy']).toBe('active');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('NusaMarket');
    expect(errors).toEqual([]);
  });

  test('mengembalikan status HTTP 404 pada rute yang tidak tersedia', async ({ page }) => {
    const response = await page.goto('/products/tidak-ada');
    expect(response?.status()).toBe(404);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('404');
  });
});
