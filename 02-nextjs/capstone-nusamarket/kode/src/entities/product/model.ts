// File: src/entities/product/model.ts
import type { CatalogItemContract } from '@nusamarket/contracts';

export function formatIdr(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function isAvailableProduct(item: CatalogItemContract): boolean {
  return item.inStock && item.priceIdr > 0;
}
