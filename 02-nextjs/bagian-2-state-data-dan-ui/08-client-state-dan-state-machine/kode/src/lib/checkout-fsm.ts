// File: src/lib/checkout-fsm.ts
export interface CartLineItem {
  readonly id: string;
  readonly name: string;
  readonly priceIdr: number;
  readonly quantity: number;
}

export type CheckoutState =
  | { readonly step: 'cart'; readonly items: readonly CartLineItem[] }
  | {
      readonly step: 'shipping';
      readonly items: readonly CartLineItem[];
      readonly city: string;
    }
  | {
      readonly step: 'qris_pending';
      readonly items: readonly CartLineItem[];
      readonly city: string;
      readonly invoiceId: string;
    }
  | {
      readonly step: 'paid';
      readonly invoiceId: string;
      readonly totalIdr: number;
    }
  | {
      readonly step: 'expired';
      readonly items: readonly CartLineItem[];
      readonly reason: string;
    };

export type CheckoutEvent =
  | { readonly type: 'PROCEED_TO_SHIPPING' }
  | { readonly type: 'SUBMIT_SHIPPING'; readonly city: string; readonly invoiceId: string }
  | { readonly type: 'CONFIRM_QRIS_PAID' }
  | { readonly type: 'EXPIRE_QRIS'; readonly reason: string }
  | { readonly type: 'RESET_TO_CART' };

export function computeCartTotalIdr(items: readonly CartLineItem[]): number {
  return items.reduce((sum, item) => sum + item.priceIdr * item.quantity, 0);
}

export function transitionCheckout(
  state: CheckoutState,
  event: CheckoutEvent,
): CheckoutState {
  switch (state.step) {
    case 'cart':
      if (event.type === 'PROCEED_TO_SHIPPING' && state.items.length > 0) {
        return { step: 'shipping', items: state.items, city: 'Bandung' };
      }
      return state;

    case 'shipping':
      if (event.type === 'SUBMIT_SHIPPING' && event.city.trim().length >= 2) {
        return {
          step: 'qris_pending',
          items: state.items,
          city: event.city.trim(),
          invoiceId: event.invoiceId,
        };
      }
      if (event.type === 'RESET_TO_CART') {
        return { step: 'cart', items: state.items };
      }
      return state;

    case 'qris_pending':
      if (event.type === 'CONFIRM_QRIS_PAID') {
        return {
          step: 'paid',
          invoiceId: state.invoiceId,
          totalIdr: computeCartTotalIdr(state.items),
        };
      }
      if (event.type === 'EXPIRE_QRIS') {
        return {
          step: 'expired',
          items: state.items,
          reason: event.reason,
        };
      }
      return state;

    case 'expired':
      if (event.type === 'RESET_TO_CART') {
        return { step: 'cart', items: state.items };
      }
      return state;

    case 'paid':
      return state;
  }
}
