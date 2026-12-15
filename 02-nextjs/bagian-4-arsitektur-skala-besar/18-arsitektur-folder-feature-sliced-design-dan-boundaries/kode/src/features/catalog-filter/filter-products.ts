// File: src/features/catalog-filter/filter-products.ts
import type { ProductEntity } from '../../entities/product';

export function filterProductsByCategory(
  products: readonly ProductEntity[],
  category?: string,
): readonly ProductEntity[] {
  const normalized = category?.trim().toLowerCase();
  if (!normalized || normalized === 'semua') return products;
  return products.filter((p) => p.category === normalized);
}
