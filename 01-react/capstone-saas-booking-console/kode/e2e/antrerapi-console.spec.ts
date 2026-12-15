// File: e2e/antrerapi-console.spec.ts
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { AntreRapiConsolePage } from './pages/antrerapi-console.page.ts';

test('Capstone M3 E2E: render konsol, switch role RBAC, dan gate WCAG axe-core', async ({ page }) => {
  await page.route('https://api.antrerapi.test/v1/bookings', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ items: [] }),
    }),
  );

  const consolePage = new AntreRapiConsolePage(page);
  await consolePage.goto();
  await consolePage.selectRole('OWNER');
  await expect(page.getByText('Akses Billing OWNER')).toBeVisible();

  const axeResult = await new AxeBuilder({ page }).analyze();
  expect(axeResult.violations).toEqual([]);
});
