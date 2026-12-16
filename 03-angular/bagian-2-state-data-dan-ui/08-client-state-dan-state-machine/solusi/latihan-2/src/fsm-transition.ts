// File: src/fsm-transition.ts
export type WorkflowState =
  | { readonly status: 'draft'; readonly id: string; readonly makerId: string }
  | {
      readonly status: 'pending';
      readonly id: string;
      readonly makerId: string;
    }
  | {
      readonly status: 'approved';
      readonly id: string;
      readonly makerId: string;
      readonly checkerId: string;
    };

export type WorkflowEvent =
  | { readonly type: 'SUBMIT' }
  | { readonly type: 'APPROVE'; readonly checkerId: string };

export type TransitionResult =
  | { readonly ok: true; readonly state: WorkflowState }
  | { readonly ok: false; readonly error: string };

export function transitionTransferWorkflow(
  state: WorkflowState,
  event: WorkflowEvent
): TransitionResult {
  if (state.status === 'draft' && event.type === 'SUBMIT') {
    return {
      ok: true,
      state: { status: 'pending', id: state.id, makerId: state.makerId },
    };
  }
  if (state.status === 'pending' && event.type === 'APPROVE') {
    if (event.checkerId === state.makerId) {
      return {
        ok: false,
        error: 'BR-01: Maker dilarang menyetujui transaksi sendiri.',
      };
    }
    return {
      ok: true,
      state: {
        status: 'approved',
        id: state.id,
        makerId: state.makerId,
        checkerId: event.checkerId,
      },
    };
  }
  return {
    ok: false,
    error: `Transisi ilegal dari ${state.status} dengan event ${event.type}`,
  };
}
