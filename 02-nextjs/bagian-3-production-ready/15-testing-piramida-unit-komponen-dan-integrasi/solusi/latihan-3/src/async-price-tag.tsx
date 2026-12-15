// File: src/async-price-tag.tsx
export async function AsyncPriceTag({ priceIdr }: { priceIdr: number }) {
  const formatted = await Promise.resolve(`Rp ${priceIdr.toLocaleString('id-ID')}`);
  return <span data-testid="async-price">{formatted}</span>;
}
