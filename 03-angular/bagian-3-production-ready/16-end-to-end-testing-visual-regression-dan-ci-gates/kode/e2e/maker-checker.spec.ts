// File: e2e/maker-checker.spec.ts
import { expect, test } from '@playwright/test';
import { MakerCheckerPage } from './maker-checker.pom';

test('alur maker-checker FinCore dan landmark WCAG dasar', async ({ page }) => {
  const pom = new MakerCheckerPage(page);
  await pom.goto();
  await expect(page.getByRole('main')).toBeVisible();
  await pom.submitTransferAsMaker();
  await pom.expectStatus('PENDING_APPROVAL');
  await pom.approveAsChecker();
  await pom.expectStatus('APPROVED');
});
