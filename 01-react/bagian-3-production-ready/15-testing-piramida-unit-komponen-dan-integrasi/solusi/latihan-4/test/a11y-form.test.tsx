// File: test/a11y-form.test.tsx
import { cleanup, render } from '@testing-library/react';
import axe from 'axe-core';
import { afterEach, describe, expect, it } from 'vitest';
import { AccessibleBookingForm, BrokenBookingForm } from '../src/a11y-form.tsx';

afterEach(() => {
  cleanup();
});

describe('Latihan 4 · Audit axe-core', () => {
  it('meluluskan form berlabel dan mendeteksi pelanggaran pada form tanpa label', async () => {
    const cleanRender = render(<AccessibleBookingForm />);
    const cleanResult = await axe.run(cleanRender.container, {
      rules: { 'color-contrast': { enabled: false } },
    });
    expect(cleanResult.violations).toHaveLength(0);

    cleanup();

    const brokenRender = render(<BrokenBookingForm />);
    const brokenResult = await axe.run(brokenRender.container, {
      rules: { 'color-contrast': { enabled: false } },
    });
    expect(brokenResult.violations.length).toBeGreaterThan(0);
  });
});
