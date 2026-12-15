// File: src/app/page.tsx
import { Suspense } from 'react';
import { QueryCatalogIsland } from '../components/query-catalog-island';
import { getCachedPublicCatalog } from '../server/cached-catalog';

async function CachedCatalogSection() {
  const items = await getCachedPublicCatalog();
  return <QueryCatalogIsland initialData={items} />;
}

export default function HomePage() {
  return (
    <main>
      <h1>NusaMarket · Cache Components & ACL (M09)</h1>
      <Suspense fallback={<p>Memuat katalog...</p>}>
        <CachedCatalogSection />
      </Suspense>
    </main>
  );
}
