// File: src/app/page.tsx
import { InteractiveBadge } from '../components/interactive-badge';
import { formatIdr, getFeaturedCatalog } from '../lib/catalog-summary';

export default async function HomePage() {
  const products = getFeaturedCatalog();

  return (
    <main>
      <h1>NusaMarket · Katalog Kurasi Server-First</h1>
      <ul data-testid="catalog-list">
        {products.map((item) => (
          <li key={item.id}>
            <strong>{item.name}</strong> — {formatIdr(item.priceIdr)}
          </li>
        ))}
      </ul>
      <InteractiveBadge initialLikes={12} />
    </main>
  );
}
