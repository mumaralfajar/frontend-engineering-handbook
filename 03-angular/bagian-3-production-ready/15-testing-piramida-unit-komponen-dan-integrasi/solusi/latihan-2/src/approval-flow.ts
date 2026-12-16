// File: src/approval-flow.ts
export type ApprovalStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export function assertValidApprovalFlow(
  from: ApprovalStatus,
  to: ApprovalStatus
): boolean {
  return from === 'PENDING' && (to === 'APPROVED' || to === 'REJECTED');
}
