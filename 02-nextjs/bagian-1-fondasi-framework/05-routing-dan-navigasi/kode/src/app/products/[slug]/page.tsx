// File: src/app/products/[slug]/page.tsx
import { notFound } from 'next/navigation';

const PRODUCTS: Readonly<Record<string, { name: string; priceIdr: number }>> = {
  'kopi-gayo': { name: 'Kopi Arabika Gayo 250g', priceIdr: 85000 },
  'tenun-sikka': { name: 'Tenun Ikat Sikka', priceIdr: 420000 },
};

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const product = PRODUCTS[slug];
  if (!product) {
    notFound();
  }

  return (
    <main>
      <h1 data-testid="product-title">{product.name}</h1>
      <p>Rp {product.priceIdr.toLocaleString('id-ID')}</p>
    </main>
  );
}
