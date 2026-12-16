// File: test/policy.test.ts
import { describe, expect, it } from 'vitest';
import { evaluateMakerCheckerPolicy } from '../src/policy.js';

describe('Latihan 1 · RBAC + ABAC BR-01', () => {
  it('hanya mengizinkan CHECKER berbeda userId pada cabang yang sama', () => {
    expect(
      evaluateMakerCheckerPolicy(
        { userId: 'CHK-1', role: 'CHECKER', branchCode: 'JKT-01' },
        { makerId: 'MKR-1', branchCode: 'JKT-01' }
      )
    ).toEqual({ allowed: true });

    expect(
      evaluateMakerCheckerPolicy(
        { userId: 'MKR-1', role: 'CHECKER', branchCode: 'JKT-01' },
        { makerId: 'MKR-1', branchCode: 'JKT-01' }
      ).allowed
    ).toBe(false);
  });
});
