// File: src/checkout-fsm.ts
export type CheckoutState =
  | { readonly status: 'editing'; readonly itemCount: number }
  | { readonly status: 'submitting'; readonly idempotencyKey: string }
  | { readonly status: 'paid'; readonly receiptCode: string; readonly totalIdr: number }
  | { readonly status: 'failed'; readonly reason: string; readonly canRetry: boolean };

export type CheckoutEvent =
  | { readonly type: 'SUBMIT'; readonly idempotencyKey: string }
  | { readonly type: 'PAYMENT_OK'; readonly receiptCode: string; readonly totalIdr: number }
  | { readonly type: 'PAYMENT_FAIL'; readonly reason: string; readonly canRetry: boolean }
  | { readonly type: 'BACK_TO_EDIT'; readonly itemCount: number };

function assertNever(value: never): never {
  throw new Error(`Event atau state checkout tak tertangani: ${JSON.stringify(value)}`);
}

export function transitionCheckout(state: CheckoutState, event: CheckoutEvent): CheckoutState {
  switch (event.type) {
    case 'SUBMIT':
      if (state.status !== 'editing' && state.status !== 'failed') {
        return state;
      }
      if (state.status === 'failed' && !state.canRetry) {
        return state;
      }
      if (state.status === 'editing' && state.itemCount <= 0) {
        return { status: 'failed', reason: 'Keranjang kosong', canRetry: false };
      }
      return { status: 'submitting', idempotencyKey: event.idempotencyKey };
    case 'PAYMENT_OK':
      if (state.status !== 'submitting') return state;
      return { status: 'paid', receiptCode: event.receiptCode, totalIdr: event.totalIdr };
    case 'PAYMENT_FAIL':
      if (state.status !== 'submitting') return state;
      return { status: 'failed', reason: event.reason, canRetry: event.canRetry };
    case 'BACK_TO_EDIT':
      if (state.status === 'paid' || state.status === 'submitting') return state;
      return { status: 'editing', itemCount: event.itemCount };
    default:
      return assertNever(event);
  }
}
