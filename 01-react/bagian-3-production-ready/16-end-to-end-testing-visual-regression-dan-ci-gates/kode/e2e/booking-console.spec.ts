// File: e2e/booking-console.spec.ts
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { BookingConsolePage } from './pages/booking-console.page.ts';

test('check-in E2E dengan network route mock, visual snapshot, dan gate WCAG axe-core', async ({
  page,
}) => {
  await page.route('**/v1/bookings', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        items: [
          { id: 'AR-101', customerName: 'Ayu Lestari', status: 'MENUNGGU' },
          { id: 'AR-102', customerName: 'Budi Santoso', status: 'MENUNGGU' },
        ],
      }),
    }),
  );

  const consolePage = new BookingConsolePage(page);
  await consolePage.goto();
  await consolePage.checkin('AR-101');

  await expect(page.getByTestId('e2e-status-AR-101')).toHaveText('CHECKIN');
  await expect(page).toHaveScreenshot('booking-console.png');

  const axeResult = await new AxeBuilder({ page }).analyze();
  expect(axeResult.violations).toEqual([]);
});
