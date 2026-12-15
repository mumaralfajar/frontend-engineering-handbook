// File: src/use-promise-badge.tsx
'use client';

import { use } from 'react';

export function StockPromiseBadge({ stockPromise }: { stockPromise: Promise<number> }) {
  const stock = use(stockPromise);
  return <span data-testid="stock-count">Stok: {stock}</span>;
}
