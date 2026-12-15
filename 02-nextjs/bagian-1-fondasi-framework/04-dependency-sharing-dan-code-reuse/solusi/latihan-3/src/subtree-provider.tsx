// File: src/subtree-provider.tsx
'use client';

import { createContext, useContext, type ReactNode } from 'react';

const CurrencyCtx = createContext<'IDR' | 'USD'>('IDR');

export function CurrencyProvider({
  currency,
  children,
}: {
  currency: 'IDR' | 'USD';
  children: ReactNode;
}) {
  return <CurrencyCtx.Provider value={currency}>{children}</CurrencyCtx.Provider>;
}

export function CurrencyBadge() {
  const currency = useContext(CurrencyCtx);
  return <span data-testid="currency-badge">{currency}</span>;
}
