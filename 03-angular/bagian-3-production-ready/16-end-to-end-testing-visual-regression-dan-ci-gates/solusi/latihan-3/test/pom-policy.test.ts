// File: test/pom-policy.test.ts
import { describe, expect, it } from 'vitest';
import { isAccessiblePlaywrightCall } from '../src/pom-policy.js';

describe('Latihan 3 · Playwright POM Locator Policy', () => {
  it('menerima getByRole dan menolak waitForTimeout', () => {
    expect(
      isAccessiblePlaywrightCall("page.getByRole('button', { name: 'Kirim' })")
    ).toBe(true);
    expect(isAccessiblePlaywrightCall('page.waitForTimeout(2000)')).toBe(false);
  });
});
