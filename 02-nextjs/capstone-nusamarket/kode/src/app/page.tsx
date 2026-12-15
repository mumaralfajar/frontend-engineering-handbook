// File: src/app/page.tsx
import { Suspense } from 'react';
import { AddToCartForm } from '../components/add-to-cart-form';
import { HeroBanner } from '../components/hero-banner';
import { getCachedCatalogShell } from '../server/catalog-cache';
import { formatIdrInteger, listPublicProducts } from '../server/catalog-dal';

async function DynamicCartSlot() {
  const products = await listPublicProducts();
  return <AddToCartForm products={products} />;
}

async function CachedCatalogSection() {
  const products = await getCachedCatalogShell();
  return (
    <ul data-testid="home-products">
      {products.map((p) => (
        <li key={p.id}>
          {p.name} — {formatIdrInteger(p.priceIdr)}
        </li>
      ))}
    </ul>
  );
}

export default function HomePage() {
  return (
    <main>
      <h1>NusaMarket · Produk Lokal Kurasi</h1>
      <HeroBanner />
      <Suspense fallback={<p>Memuat katalog ter-cache...</p>}>
        <CachedCatalogSection />
      </Suspense>
      <Suspense fallback={<p>Menyiapkan keranjang belanja...</p>}>
        <DynamicCartSlot />
      </Suspense>
    </main>
  );
}
