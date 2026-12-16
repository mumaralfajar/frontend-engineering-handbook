// File: test/fsm-transition.test.ts
import { describe, expect, it } from 'vitest';
import { transitionTransferWorkflow } from '../src/fsm-transition.js';

describe('Latihan 2 · FSM Transition BR-01', () => {
  it('menolak self-approval serta transisi langsung draft -> approved', () => {
    const draft = { status: 'draft' as const, id: 'TX-1', makerId: 'MKR-1' };
    const illegal = transitionTransferWorkflow(draft, {
      type: 'APPROVE',
      checkerId: 'CHK-1',
    });
    expect(illegal.ok).toBe(false);

    const submitted = transitionTransferWorkflow(draft, { type: 'SUBMIT' });
    expect(submitted.ok).toBe(true);
    if (!submitted.ok) return;

    const selfApprove = transitionTransferWorkflow(submitted.state, {
      type: 'APPROVE',
      checkerId: 'MKR-1',
    });
    expect(selfApprove.ok).toBe(false);

    const validApprove = transitionTransferWorkflow(submitted.state, {
      type: 'APPROVE',
      checkerId: 'CHK-1',
    });
    expect(validApprove).toEqual({
      ok: true,
      state: {
        status: 'approved',
        id: 'TX-1',
        makerId: 'MKR-1',
        checkerId: 'CHK-1',
      },
    });
  });
});
