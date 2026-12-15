// File: src/app/products/page.tsx
import { Suspense } from 'react';
import { AddToCartForm } from '../../components/add-to-cart-form';
import { formatIdrInteger, listPublicProducts } from '../../server/catalog-dal';

async function ProductCatalogList({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; q?: string }>;
}) {
  const resolved = await searchParams;
  const products = await listPublicProducts({
    category: resolved.category,
    q: resolved.q,
  });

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

export default function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; q?: string }>;
}) {
  return (
    <main>
      <h1>Katalog NusaMarket</h1>
      <Suspense fallback={<p>Menyiapkan daftar produk...</p>}>
        <ProductCatalogList searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
