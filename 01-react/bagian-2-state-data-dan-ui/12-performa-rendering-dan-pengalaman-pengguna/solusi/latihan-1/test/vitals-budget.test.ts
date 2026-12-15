// File: test/vitals-budget.test.ts
import { describe, expect, it } from 'vitest';
import { checkVitalsBudget } from '../src/vitals-budget.ts';

describe('Latihan 1 · checkVitalsBudget', () => {
  it('meluluskan metrik di bawah ambang dan melaporkan pelanggaran secara spesifik', () => {
    expect(checkVitalsBudget({ lcpMs: 2100, inpMs: 120, cls: 0.05 })).toEqual({
      passed: true,
      violations: [],
    });

    const bad = checkVitalsBudget({ lcpMs: 2900, inpMs: 240, cls: 0.05 });
    expect(bad.passed).toBe(false);
    expect(bad.violations).toEqual(['LCP melebihi 2500ms', 'INP melebihi 200ms']);
  });
});
