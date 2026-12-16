// File: test/a11y-gate.test.ts
import { describe, expect, it } from 'vitest';
import { hasBlockingA11yViolation } from '../src/a11y-gate.js';

describe('Latihan 4 · WCAG axe-core Gate', () => {
  it('memblokir pelanggaran serious/critical dan meloloskan minor', () => {
    expect(
      hasBlockingA11yViolation([{ id: 'region', impact: 'minor' }])
    ).toBe(false);
    expect(
      hasBlockingA11yViolation([{ id: 'color-contrast', impact: 'serious' }])
    ).toBe(true);
  });
});
