// File: src/components/checkout-store-provider.tsx
'use client';

import { createContext, useContext, useEffect, useRef, type ReactNode } from 'react';
import { useStore } from 'zustand';
import type { CartLineItem } from '../lib/checkout-fsm';
import {
  type CheckoutStoreApi,
  type CheckoutStoreState,
  createCheckoutStore,
} from '../store/checkout-store';

const CheckoutStoreContext = createContext<CheckoutStoreApi | null>(null);
const DRAFT_KEY = 'nusamarket.checkout.city';

export function CheckoutStoreProvider({
  initialItems,
  children,
}: {
  initialItems: readonly CartLineItem[];
  children: ReactNode;
}) {
  const storeRef = useRef<CheckoutStoreApi | null>(null);
  if (!storeRef.current) {
    storeRef.current = createCheckoutStore(initialItems);
  }

  useEffect(() => {
    try {
      const savedCity = window.localStorage.getItem(DRAFT_KEY);
      if (savedCity && savedCity.trim().length > 0) {
        storeRef.current?.getState().setCityDraft(savedCity);
      }
    } catch {
      // Abaikan saat storage tidak tersedia.
    }
  }, []);

  return (
    <CheckoutStoreContext.Provider value={storeRef.current}>
      {children}
    </CheckoutStoreContext.Provider>
  );
}

export function useCheckoutStore<T>(selector: (state: CheckoutStoreState) => T): T {
  const store = useContext(CheckoutStoreContext);
  if (!store) {
    throw new Error('useCheckoutStore wajib dipakai di dalam CheckoutStoreProvider.');
  }
  return useStore(store, selector);
}
