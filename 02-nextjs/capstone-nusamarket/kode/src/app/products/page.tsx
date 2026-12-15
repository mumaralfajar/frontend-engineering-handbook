// File: src/app/products/page.tsx
import { Suspense } from 'react';
import { AddToCartForm } from '../../components/add-to-cart-form';
import { formatIdrInteger, listPublicProducts } from '../../server/catalog-dal';

async function ProductCatalogList({
  category,
  q,
}: {
  category?: string | undefined;
  q?: string | undefined;
}) {
  const products = await listPublicProducts({ category, q });

  return (
    <>
      <ul data-testid="products-list">
        {products.map((item) => (
          <li key={item.id}>
            <strong>{item.name}</strong> [{item.category}] — {formatIdrInteger(item.priceIdr)}
          </li>
        ))}
      </ul>
      <AddToCartForm products={products} />
    </>
  );
}

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; q?: string }>;
}) {
  const resolved = await searchParams;

  return (
    <main>
      <h1>Katalog NusaMarket</h1>
      <Suspense fallback={<p>Menyiapkan daftar produk...</p>}>
        <ProductCatalogList category={resolved.category} q={resolved.q} />
      </Suspense>
    </main>
  );
}
