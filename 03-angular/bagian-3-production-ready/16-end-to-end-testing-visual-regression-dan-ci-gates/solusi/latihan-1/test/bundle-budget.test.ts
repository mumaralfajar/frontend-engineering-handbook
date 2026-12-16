// File: test/bundle-budget.test.ts
import { describe, expect, it } from 'vitest';
import { evaluateBundleBudget } from '../src/bundle-budget.js';

describe('Latihan 1 · Bundle Budget', () => {
  it('mengembalikan PASS, WARN, atau FAIL sesuai ambang batas KB', () => {
    expect(evaluateBundleBudget(240)).toBe('PASS');
    expect(evaluateBundleBudget(380)).toBe('WARN');
    expect(evaluateBundleBudget(520)).toBe('FAIL');
  });
});
