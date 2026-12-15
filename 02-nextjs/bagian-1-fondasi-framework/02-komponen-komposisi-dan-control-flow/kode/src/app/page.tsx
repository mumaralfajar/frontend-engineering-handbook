// File: src/app/page.tsx
import { Suspense } from 'react';
import { FilterDrawer } from '../components/filter-drawer';
import { ProductCardList } from '../components/product-card-list';

export default function HomePage() {
  return (
    <main>
      <h1>NusaMarket · Komposisi Server &amp; Client Component</h1>
      <FilterDrawer title="Panel Katalog">
        <Suspense fallback={<p>Memuat katalog...</p>}>
          <ProductCardList />
        </Suspense>
      </FilterDrawer>
    </main>
  );
}
