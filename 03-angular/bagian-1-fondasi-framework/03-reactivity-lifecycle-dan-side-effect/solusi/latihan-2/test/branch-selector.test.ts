// File: test/branch-selector.test.ts
import { describe, expect, it } from 'vitest';
import { createBranchAccountSelector } from '../src/branch-selector';

describe('Latihan 2 — linkedSignal Selector', () => {
  it('bisa di-override manual dan ter-reset saat cabang berubah', () => {
    const s = createBranchAccountSelector();
    expect(s.selectedAccount()).toBe('JKT-01');
    s.selectedAccount.set('JKT-02');
    expect(s.selectedAccount()).toBe('JKT-02');
    s.branch.set('BDG');
    expect(s.selectedAccount()).toBe('BDG-01');
  });
});
