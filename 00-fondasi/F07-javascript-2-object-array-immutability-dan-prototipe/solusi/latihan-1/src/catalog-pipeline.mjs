// File: src/catalog-pipeline.mjs
export function processCatalog(items) {
  const available = items.filter((item) => item.stock > 0);
  const sorted = available.toSorted((a, b) => a.priceIdr - b.priceIdr);
  const byCategory = Object.groupBy(sorted, (item) => item.category);
  const index = new Map(sorted.map((item) => [item.sku, item]));
  return { sorted, byCategory, index };
}
