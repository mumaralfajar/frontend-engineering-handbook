// File: test/approval-flow.test.ts
import { describe, expect, it } from 'vitest';
import { assertValidApprovalFlow } from '../src/approval-flow.js';

describe('Latihan 2 · Approval Flow Helper', () => {
  it('hanya mengizinkan transisi dari PENDING ke APPROVED/REJECTED', () => {
    expect(assertValidApprovalFlow('PENDING', 'APPROVED')).toBe(true);
    expect(assertValidApprovalFlow('APPROVED', 'REJECTED')).toBe(false);
  });
});
