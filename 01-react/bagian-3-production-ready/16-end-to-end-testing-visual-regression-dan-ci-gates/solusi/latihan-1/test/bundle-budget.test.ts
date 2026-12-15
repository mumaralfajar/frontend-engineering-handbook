// File: test/bundle-budget.test.ts
import { describe, expect, it } from 'vitest';
import { checkBundleBudget } from '../src/bundle-budget.ts';

describe('Latihan 1 · checkBundleBudget', () => {
  it('meluluskan chunk di bawah batas dan menandai chunk berlebih', () => {
    expect(checkBundleBudget([{ name: 'app.js', gzipBytes: 70_000 }], 95_000).passed).toBe(true);
    const over = checkBundleBudget([{ name: 'vendor.js', gzipBytes: 120_000 }], 95_000);
    expect(over.passed).toBe(false);
    expect(over.violations[0]?.name).toBe('vendor.js');
  });
});
