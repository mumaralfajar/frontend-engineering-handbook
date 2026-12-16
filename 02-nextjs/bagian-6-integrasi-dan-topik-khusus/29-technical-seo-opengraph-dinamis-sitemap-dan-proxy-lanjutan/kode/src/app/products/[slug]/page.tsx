// File: src/app/products/[slug]/page.tsx
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import {
  SEO_PRODUCTS,
  buildProductJsonLd,
  serializeSafeJsonLd,
} from '@/lib/seo-schema';

export function generateStaticParams() {
  return SEO_PRODUCTS.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const product = SEO_PRODUCTS.find((p) => p.slug === slug);
  if (!product) return { title: 'Produk Tidak Ditemukan' };
  return {
    title: `${product.name} | NusaMarket`,
    description: product.description,
    alternates: {
      canonical: `https://nusamarket.test/products/${product.slug}`,
    },
  };
}

export default async function ProductSeoPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const product = SEO_PRODUCTS.find((p) => p.slug === slug);
  if (!product) notFound();

  const jsonLd = serializeSafeJsonLd(buildProductJsonLd(product));

  return (
    <main>
      <h1>{product.name}</h1>
      <p>{product.description}</p>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd }}
      />
    </main>
  );
}
