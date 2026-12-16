// File: test/budget-check.test.ts
import { describe, expect, it } from 'vitest';
import { checkInitialBudgetKb } from '../src/budget-check';

describe('Latihan 4 — Pemeriksa Anggaran Bundle Awal', () => {
  it('meloloskan ukuran <= batas dan menolak jika melewati batas', () => {
    expect(checkInitialBudgetKb(210, 500)).toBe(true);
    expect(checkInitialBudgetKb(540, 500)).toBe(false);
  });
});
