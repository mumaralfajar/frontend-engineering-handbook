// File: src/app/page.tsx
import { formatIdr } from '../entities/product';
import { filterProductsByCategory } from '../features/catalog-filter';
import { listPublicProductsFromDal } from '../server/dal/catalog-dal';

export default async function HomePage() {
  const allProducts = await listPublicProductsFromDal();
  const visible = filterProductsByCategory(allProducts, 'semua');

  return (
    <main>
      <h1>NusaMarket · FSD & Boundaries (M18)</h1>
      <ul>
        {visible.map((p) => (
          <li key={p.id}>
            {p.name} — {formatIdr(p.priceIdr)}
          </li>
        ))}
      </ul>
    </main>
  );
}
