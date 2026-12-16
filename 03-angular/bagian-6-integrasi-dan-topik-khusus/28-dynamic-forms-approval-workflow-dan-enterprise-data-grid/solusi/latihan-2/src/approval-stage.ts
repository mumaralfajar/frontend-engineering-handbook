// File: src/approval-stage.ts
export type Stage = 'draft' | 'submitted_maker' | 'checked_checker' | 'verified_final';

export interface WorkflowState {
  readonly stage: Stage;
  readonly makerId?: string;
  readonly checkerId?: string;
}

export function transitionApprovalStage(
  state: WorkflowState,
  actorId: string
): WorkflowState {
  if (state.stage === 'draft') {
    return { stage: 'submitted_maker', makerId: actorId };
  }
  if (state.stage === 'submitted_maker') {
    if (state.makerId === actorId) {
      throw new Error('BR-01: Checker harus berbeda dari Maker.');
    }
    return { ...state, stage: 'checked_checker', checkerId: actorId };
  }
  if (state.stage === 'checked_checker') {
    if (state.makerId === actorId || state.checkerId === actorId) {
      throw new Error('BR-01: Verifier harus berbeda dari Maker dan Checker.');
    }
    return { ...state, stage: 'verified_final' };
  }
  throw new Error('Workflow sudah final.');
}
