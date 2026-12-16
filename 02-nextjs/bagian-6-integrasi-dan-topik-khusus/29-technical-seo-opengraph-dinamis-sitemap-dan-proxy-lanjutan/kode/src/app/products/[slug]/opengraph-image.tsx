// File: src/app/products/[slug]/opengraph-image.tsx
import { ImageResponse } from 'next/og';
import { SEO_PRODUCTS } from '@/lib/seo-schema';

export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default async function OpenGraphImage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const product = SEO_PRODUCTS.find((p) => p.slug === slug);
  const title = product ? product.name : 'NusaMarket Katalog';

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          padding: 64,
          backgroundColor: '#0f766e',
          color: '#ffffff',
        }}
      >
        <div style={{ fontSize: 28, opacity: 0.9 }}>NusaMarket Storefront</div>
        <div style={{ fontSize: 56, fontWeight: 700, marginTop: 16 }}>{title}</div>
      </div>
    ),
    size
  );
}
