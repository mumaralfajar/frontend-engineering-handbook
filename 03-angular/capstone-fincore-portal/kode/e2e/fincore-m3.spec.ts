// File: e2e/fincore-m3.spec.ts
import { expect, test } from '@playwright/test';

test('FinCore M3 · navigasi portal CIF, transfer, dan landmark WCAG', async ({
  page,
}) => {
  await page.goto('/cif');
  await expect(page.getByRole('main')).toBeVisible();
  await expect(
    page.getByRole('navigation', { name: 'Navigasi FinCore' })
  ).toBeVisible();
  await page.getByRole('link', { name: 'Pemindahbukuan' }).click();
  await expect(page).toHaveURL(/\/transfer/);
});
