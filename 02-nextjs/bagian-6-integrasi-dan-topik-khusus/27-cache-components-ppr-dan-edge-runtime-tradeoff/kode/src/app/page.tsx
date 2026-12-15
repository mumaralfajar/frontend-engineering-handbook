// File: src/app/page.tsx
import { Suspense } from 'react';
import { connection } from 'next/server';
import { getCachedCatalogHighlights } from '@/server/catalog-cache';

async function DynamicStockBanner() {
  await connection();
  return <p data-slot="dynamic-suspense">Stok gudang diperbarui real-time per request.</p>;
}

export default async function HomePage() {
  const highlights = await getCachedCatalogHighlights();

  return (
    <main>
      <h1>NusaMarket Cache Components &amp; PPR</h1>
      <section data-slot="static-shell">
        <h2>Katalog Ter-cache</h2>
        <ul>
          {highlights.map((item) => (
            <li key={item.id}>
              {item.name} — Rp {item.priceIdr}
            </li>
          ))}
        </ul>
      </section>
      <Suspense fallback={<p>Memuat stok real-time...</p>}>
        <DynamicStockBanner />
      </Suspense>
    </main>
  );
}
