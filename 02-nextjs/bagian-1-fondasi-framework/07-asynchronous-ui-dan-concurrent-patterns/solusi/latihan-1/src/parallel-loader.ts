// File: src/parallel-loader.ts
export async function loadProductAndPromoParallel(
  fetchProduct: () => Promise<string>,
  fetchPromo: () => Promise<string>,
): Promise<{ product: string; promo: string }> {
  const [product, promo] = await Promise.all([fetchProduct(), fetchPromo()]);
  return { product, promo };
}
