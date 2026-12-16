// File: test/workflow-controller.test.ts
import { describe, expect, it } from 'vitest';
import { createWorkflowController } from '../src/workflow-controller.js';

describe('Latihan 4 · WorkflowController & Audit Trail', () => {
  it('merekam audit trail lengkap dan mencegah self-reject/self-approve', () => {
    const ctrl = createWorkflowController('TX-99', 'MKR-A');
    expect(ctrl.submit()).toBe(true);
    expect(ctrl.approve('MKR-A')).toBe(false);
    expect(ctrl.reject('CHK-B')).toBe(true);
    expect(ctrl.getStatus()).toBe('rejected');
    expect(ctrl.getTrail()).toHaveLength(3);
  });
});
