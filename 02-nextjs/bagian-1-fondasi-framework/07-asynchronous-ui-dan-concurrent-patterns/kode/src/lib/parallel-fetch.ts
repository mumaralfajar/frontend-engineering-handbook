// File: src/lib/parallel-fetch.ts
export interface CatalogAndEditorial {
  readonly products: readonly string[];
  readonly editorialHeadline: string;
}

export async function fetchHomeOverviewParallel(
  loadProducts: () => Promise<readonly string[]>,
  loadHeadline: () => Promise<string>,
): Promise<CatalogAndEditorial> {
  const [products, editorialHeadline] = await Promise.all([loadProducts(), loadHeadline()]);
  return { products, editorialHeadline };
}
