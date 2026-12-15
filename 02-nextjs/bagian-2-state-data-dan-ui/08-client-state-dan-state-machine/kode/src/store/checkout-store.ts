// File: src/store/checkout-store.ts
import { createStore } from 'zustand/vanilla';
import {
  type CartLineItem,
  type CheckoutEvent,
  type CheckoutState,
  transitionCheckout,
} from '../lib/checkout-fsm';

export interface CheckoutStoreState {
  readonly machine: CheckoutState;
  readonly hydratedCityDraft: string;
  readonly setCityDraft: (city: string) => void;
  readonly addItem: (item: CartLineItem) => void;
  readonly dispatch: (event: CheckoutEvent) => void;
}

export type CheckoutStoreApi = ReturnType<typeof createCheckoutStore>;

export function createCheckoutStore(initialItems: readonly CartLineItem[]) {
  return createStore<CheckoutStoreState>((set) => ({
    machine: {
      step: 'cart',
      items: initialItems,
    },
    hydratedCityDraft: 'Bandung',
    setCityDraft: (city) => set({ hydratedCityDraft: city }),
    addItem: (item) =>
      set((prev) => {
        if (prev.machine.step !== 'cart') return prev;
        return {
          machine: {
            step: 'cart',
            items: [...prev.machine.items, item],
          },
        };
      }),
    dispatch: (event) =>
      set((prev) => ({
        machine: transitionCheckout(prev.machine, event),
      })),
  }));
}
