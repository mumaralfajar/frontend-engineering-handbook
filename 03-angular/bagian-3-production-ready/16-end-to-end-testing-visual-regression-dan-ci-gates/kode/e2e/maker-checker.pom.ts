// File: e2e/maker-checker.pom.ts
import { expect, type Page } from '@playwright/test';

export class MakerCheckerPage {
  constructor(private readonly page: Page) {}

  async goto(): Promise<void> {
    await this.page.goto('/');
  }

  async submitTransferAsMaker(): Promise<void> {
    await this.page.getByRole('button', { name: 'Ajukan Transaksi' }).click();
  }

  async approveAsChecker(): Promise<void> {
    await this.page.getByRole('button', { name: 'Setujui Checker' }).click();
  }

  async expectStatus(status: string): Promise<void> {
    await expect(this.page.getByRole('status')).toContainText(status);
  }
}
