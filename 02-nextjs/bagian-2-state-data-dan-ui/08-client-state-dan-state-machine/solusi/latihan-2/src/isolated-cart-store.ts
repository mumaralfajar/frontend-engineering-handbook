// File: src/isolated-cart-store.ts
import { createStore } from 'zustand/vanilla';

export interface IsolatedCartState {
  readonly count: number;
  readonly increment: () => void;
}

export function createIsolatedCartStore(initialCount = 0) {
  return createStore<IsolatedCartState>((set) => ({
    count: initialCount,
    increment: () => set((s) => ({ count: s.count + 1 })),
  }));
}
