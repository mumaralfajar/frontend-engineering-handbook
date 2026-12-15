// File: e2e/pages/booking-console.page.ts
import { expect, type Page } from '@playwright/test';

export class BookingConsolePage {
  readonly page: Page;

  constructor(page: Page) {
    this.page = page;
  }

  async goto() {
    await this.page.goto('/');
    await expect(this.page.getByRole('heading', { name: /AntreRapi Console/ })).toBeVisible();
  }

  async checkin(bookingId: string) {
    await this.page.getByRole('button', { name: `Check-in ${bookingId}` }).click();
    await expect(this.page.getByRole('status')).toContainText(bookingId);
  }
}
