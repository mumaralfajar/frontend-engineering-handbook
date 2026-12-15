// File: src/app/page.tsx
import { CartBadgeButton } from '../components/cart-provider';
import { getPublicCatalogCached } from '../server/product-dal';

export default async function HomePage() {
  const products = await getPublicCatalogCached();

  return (
    <main>
      <h1>NusaMarket · DAL Aman &amp; React cache()</h1>
      <ul data-testid="dal-catalog">
        {products.map((p) => (
          <li key={p.id}>
            {p.name} — Rp {p.retailPriceIdr.toLocaleString('id-ID')}
          </li>
        ))}
      </ul>
      <CartBadgeButton />
    </main>
  );
}
