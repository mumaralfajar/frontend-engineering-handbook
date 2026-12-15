// File: e2e/pages/antrerapi-console.page.ts
import { expect, type Page } from '@playwright/test';

export class AntreRapiConsolePage {
  readonly page: Page;

  constructor(page: Page) {
    this.page = page;
  }

  async goto() {
    await this.page.goto('/');
    await expect(this.page.getByRole('heading', { name: 'AntreRapi Console' })).toBeVisible();
  }

  async selectRole(role: 'STAFF' | 'ADMIN' | 'OWNER') {
    await this.page.getByLabel('Role:').selectOption(role);
  }
}
