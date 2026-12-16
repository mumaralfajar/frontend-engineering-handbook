// File: test/approval-stage.test.ts
import { describe, expect, it } from 'vitest';
import { transitionApprovalStage } from '../src/approval-stage';

describe('M28 Latihan 2 · Transisi Approval Workflow BR-01', () => {
  it('mewajibkan aktor berbeda pada Maker, Checker, dan Verifier', () => {
    const s1 = transitionApprovalStage({ stage: 'draft' }, 'M1');
    expect(() => transitionApprovalStage(s1, 'M1')).toThrow(/BR-01/);
    const s2 = transitionApprovalStage(s1, 'C1');
    const s3 = transitionApprovalStage(s2, 'V1');
    expect(s3.stage).toBe('verified_final');
  });
});
