// File: src/app/page.tsx
import { AddToCartForm } from '../components/add-to-cart-form';
import { formatIdrInteger, listPublicProducts } from '../server/catalog-dal';

export default async function HomePage() {
  const products = await listPublicProducts();

  return (
    <main>
      <h1>NusaMarket · Produk Lokal Kurasi</h1>
      <ul data-testid="home-products">
        {products.map((p) => (
          <li key={p.id}>
            {p.name} — {formatIdrInteger(p.priceIdr)}
          </li>
        ))}
      </ul>
      <AddToCartForm products={products} />
    </main>
  );
}
