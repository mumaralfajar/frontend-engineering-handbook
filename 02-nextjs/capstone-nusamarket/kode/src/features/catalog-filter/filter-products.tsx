// File: src/features/catalog-filter/filter-products.tsx
import type { CatalogItemContract } from '@nusamarket/contracts';
import { StatusBadge } from '@nusamarket/ui';
import { formatIdr, isAvailableProduct } from '../../entities/product/model';

export function filterCatalogByCategory(
  items: CatalogItemContract[],
  category?: CatalogItemContract['category']
): CatalogItemContract[] {
  if (!category) return items;
  return items.filter((item) => item.category === category);
}

export function ProductSummaryCard({ item }: { item: CatalogItemContract }) {
  const available = isAvailableProduct(item);
  return (
    <article data-testid={`product-card-${item.slug}`}>
      <h3>{item.name}</h3>
      <p>{formatIdr(item.priceIdr)}</p>
      <StatusBadge tone={available ? 'success' : 'warning'}>
        {available ? 'Tersedia' : 'Habis'}
      </StatusBadge>
    </article>
  );
}
