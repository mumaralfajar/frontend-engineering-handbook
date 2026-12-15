// File: src/promo-qris-fsm.ts
export type PromoCheckoutState =
  | { readonly step: 'cart'; readonly subtotalIdr: number; readonly discountIdr: number }
  | { readonly step: 'qris_pending'; readonly payableIdr: number; readonly invoiceId: string }
  | { readonly step: 'expired'; readonly payableIdr: number };

export type PromoCheckoutEvent =
  | { readonly type: 'APPLY_PROMO'; readonly discountIdr: number }
  | { readonly type: 'CREATE_QRIS'; readonly invoiceId: string }
  | { readonly type: 'EXPIRE_QRIS' }
  | { readonly type: 'RETRY_PAYMENT'; readonly newInvoiceId: string };

export function transitionPromoCheckout(
  state: PromoCheckoutState,
  event: PromoCheckoutEvent,
): PromoCheckoutState {
  switch (state.step) {
    case 'cart':
      if (event.type === 'APPLY_PROMO') {
        const clamped = Math.max(0, Math.min(event.discountIdr, state.subtotalIdr));
        return { ...state, discountIdr: clamped };
      }
      if (event.type === 'CREATE_QRIS') {
        return {
          step: 'qris_pending',
          payableIdr: Math.max(0, state.subtotalIdr - state.discountIdr),
          invoiceId: event.invoiceId,
        };
      }
      return state;

    case 'qris_pending':
      if (event.type === 'EXPIRE_QRIS') {
        return { step: 'expired', payableIdr: state.payableIdr };
      }
      return state;

    case 'expired':
      if (event.type === 'RETRY_PAYMENT') {
        return {
          step: 'qris_pending',
          payableIdr: state.payableIdr,
          invoiceId: event.newInvoiceId,
        };
      }
      return state;
  }
}
