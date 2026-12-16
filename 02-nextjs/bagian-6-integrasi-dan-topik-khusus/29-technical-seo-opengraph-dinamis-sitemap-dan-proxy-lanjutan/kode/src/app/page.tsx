// File: src/app/page.tsx
import Link from 'next/link';
import { SEO_PRODUCTS } from '@/lib/seo-schema';

export default function HomePage() {
  return (
    <main>
      <h1>NusaMarket Technical SEO</h1>
      <ul>
        {SEO_PRODUCTS.map((p) => (
          <li key={p.slug}>
            <Link href={`/products/${p.slug}`}>{p.name}</Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
