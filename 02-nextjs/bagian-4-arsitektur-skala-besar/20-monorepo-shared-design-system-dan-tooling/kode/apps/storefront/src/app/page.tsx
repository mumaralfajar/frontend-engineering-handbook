// File: apps/storefront/src/app/page.tsx
import { PublicProductSchema } from '@nusamarket/contracts';
import { PriceTag } from '@nusamarket/ui';

export default function HomePage() {
  const product = PublicProductSchema.parse({
    id: 'NM-101',
    name: 'Kopi Arabika Gayo 250g',
    priceIdr: 85000,
  });

  return (
    <main>
      <h1>NusaMarket · Turborepo Monorepo (M20)</h1>
      <PriceTag product={product} />
    </main>
  );
}
