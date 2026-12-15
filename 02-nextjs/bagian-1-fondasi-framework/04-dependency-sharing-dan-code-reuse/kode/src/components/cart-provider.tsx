// File: src/components/cart-provider.tsx
'use client';

import { createContext, useContext, useState, type ReactNode } from 'react';

interface CartContextValue {
  readonly itemCount: number;
  readonly addOne: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [itemCount, setItemCount] = useState<number>(0);

  return (
    <CartContext.Provider value={{ itemCount, addOne: () => setItemCount((c) => c + 1) }}>
      {children}
    </CartContext.Provider>
  );
}

export function CartBadgeButton() {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('CartBadgeButton wajib berada di dalam CartProvider.');
  }
  return (
    <button type="button" onClick={ctx.addOne} data-testid="cart-btn">
      Keranjang ({ctx.itemCount})
    </button>
  );
}
