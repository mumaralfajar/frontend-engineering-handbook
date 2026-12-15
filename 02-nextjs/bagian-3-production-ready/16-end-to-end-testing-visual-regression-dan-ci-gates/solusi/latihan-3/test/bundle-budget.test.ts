// File: test/bundle-budget.test.ts
import { describe, expect, it } from 'vitest';
import { checkFirstLoadBudget } from '../src/bundle-budget';

describe('Latihan 3 — Budget First Load Client JS', () => {
  it('menerima ukuran di bawah budget dan menolak yang berlebih', () => {
    expect(checkFirstLoadBudget([1024 * 80, 1024 * 60], 200)).toBe(true);
    expect(checkFirstLoadBudget([1024 * 150, 1024 * 80], 200)).toBe(false);
  });
});
