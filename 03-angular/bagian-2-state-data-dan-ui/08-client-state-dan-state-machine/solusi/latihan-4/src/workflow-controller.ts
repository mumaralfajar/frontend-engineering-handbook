// File: src/workflow-controller.ts
export type AuditStatus = 'draft' | 'pending' | 'approved' | 'rejected';

export interface AuditEntry {
  readonly actorId: string;
  readonly action: 'CREATE' | 'SUBMIT' | 'APPROVE' | 'REJECT';
  readonly toStatus: AuditStatus;
}

export function createWorkflowController(txId: string, makerId: string) {
  let status: AuditStatus = 'draft';
  const trail: AuditEntry[] = [
    { actorId: makerId, action: 'CREATE', toStatus: 'draft' },
  ];

  return {
    txId,
    getStatus: (): AuditStatus => status,
    getTrail: (): readonly AuditEntry[] => trail,
    submit: (): boolean => {
      if (status !== 'draft') return false;
      status = 'pending';
      trail.push({ actorId: makerId, action: 'SUBMIT', toStatus: 'pending' });
      return true;
    },
    approve: (checkerId: string): boolean => {
      if (status !== 'pending' || checkerId === makerId) return false;
      status = 'approved';
      trail.push({
        actorId: checkerId,
        action: 'APPROVE',
        toStatus: 'approved',
      });
      return true;
    },
    reject: (checkerId: string): boolean => {
      if (status !== 'pending' || checkerId === makerId) return false;
      status = 'rejected';
      trail.push({
        actorId: checkerId,
        action: 'REJECT',
        toStatus: 'rejected',
      });
      return true;
    },
  };
}
