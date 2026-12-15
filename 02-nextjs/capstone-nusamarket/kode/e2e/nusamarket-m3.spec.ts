// File: e2e/nusamarket-m3.spec.ts
import { expect, test } from '@playwright/test';

test.describe('Capstone NusaMarket M3 — Production E2E', () => {
  test('mengembalikan HTTP 200, CSP nonce, dan nol console/hydration error', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    const response = await page.goto('/');
    expect(response?.status()).toBe(200);
    expect(response?.headers()['content-security-policy']).toContain('nonce-');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('NusaMarket');
    expect(errors).toEqual([]);
  });

  test('mengarahkan /account tanpa sesi dan mengembalikan 404 di rute tidak dikenal', async ({ page }) => {
    await page.goto('/account');
    expect(page.url()).toContain('auth=required');

    const res404 = await page.goto('/tidak-ada-rute');
    expect(res404?.status()).toBe(404);
  });
});
