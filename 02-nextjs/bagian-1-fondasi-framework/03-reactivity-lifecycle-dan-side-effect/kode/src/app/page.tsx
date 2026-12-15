// File: src/app/page.tsx
import { UrlCategoryFilter } from '../components/url-category-filter';

const CATALOG = [
  { id: 'P-1', name: 'Kopi Gayo', category: 'kopi' },
  { id: 'P-2', name: 'Tenun Sikka', category: 'kriya' },
] as const;

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string }>;
}) {
  const resolved = await searchParams;
  const activeCategory = resolved.category ?? 'semua';
  const filtered =
    activeCategory === 'semua'
      ? CATALOG
      : CATALOG.filter((item) => item.category === activeCategory);

  return (
    <main>
      <h1>NusaMarket · Filter URL Server-First</h1>
      <UrlCategoryFilter initialCategory={activeCategory} />
      <ul data-testid="filtered-catalog">
        {filtered.map((item) => (
          <li key={item.id}>{item.name}</li>
        ))}
      </ul>
    </main>
  );
}
