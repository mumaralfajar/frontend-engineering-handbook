// File: test/inp-budget.test.ts
import { describe, expect, it } from 'vitest';
import { classifyInpBudget } from '../src/inp-budget.js';

describe('Latihan 2 · INP Budget Classifier', () => {
  it('mengklasifikasikan ambang batas INP Core Web Vitals secara akurat', () => {
    expect(classifyInpBudget(120)).toBe('GOOD');
    expect(classifyInpBudget(350)).toBe('NEEDS_IMPROVEMENT');
    expect(classifyInpBudget(620)).toBe('POOR');
  });
});
