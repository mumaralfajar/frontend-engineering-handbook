// File: test/openfeature-eval.test.ts
import { describe, expect, it } from 'vitest';
import { evaluateFeatureFlag } from '../src/openfeature-eval.js';

describe('Latihan 1 · OpenFeature Flag Evaluator', () => {
  it('menghormati kill-switch dan allowlist cabang', () => {
    expect(
      evaluateFeatureFlag(
        { enabled: true, allowedBranches: ['JKT-01'] },
        'JKT-01'
      )
    ).toBe(true);
    expect(
      evaluateFeatureFlag(
        { enabled: false, allowedBranches: ['JKT-01'] },
        'JKT-01'
      )
    ).toBe(false);
    expect(
      evaluateFeatureFlag(
        { enabled: true, allowedBranches: ['JKT-01'] },
        'SBY-02'
      )
    ).toBe(false);
  });
});
