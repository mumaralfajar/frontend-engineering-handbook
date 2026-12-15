// File: test/axe-gate.test.ts
import { describe, expect, it } from 'vitest';
import { summarizeAxeGate } from '../src/axe-gate.ts';

describe('Latihan 4 · summarizeAxeGate', () => {
  it('menggagalkan gate pada pelanggaran critical/serious dan meluluskan bila bersih', () => {
    expect(summarizeAxeGate([]).passed).toBe(true);
    const failed = summarizeAxeGate([
      { id: 'label', impact: 'critical' },
      { id: 'region', impact: 'moderate' },
    ]);
    expect(failed.passed).toBe(false);
    expect(failed.blockingRuleIds).toEqual(['label']);
  });
});
