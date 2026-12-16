// File: src/app/[locale]/page.tsx
import type { Metadata } from 'next';
import {
  SUPPORTED_LOCALES,
  buildHreflangAlternates,
  formatZonedDateTime,
  getDictionary,
  isSupportedLocale,
} from '../../lib/i18n';
import { buildProductJsonLd, serializeSafeJsonLd } from '../../lib/seo-schema';

export function generateStaticParams() {
  return SUPPORTED_LOCALES.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const active = isSupportedLocale(locale) ? locale : 'id';
  const dict = getDictionary(active);
  return {
    title: dict.title,
    description: dict.subtitle,
    alternates: buildHreflangAlternates('https://nusamarket.test', '', active),
  };
}

export default async function LocalizedStorefrontPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const active = isSupportedLocale(locale) ? locale : 'id';
  const dict = getDictionary(active);
  const jsonLd = serializeSafeJsonLd(
    buildProductJsonLd({
      slug: 'kopi-gayo-250g',
      name: 'Kopi Arabika Gayo 250g',
      description: 'Kopi spesialti dataran tinggi Gayo.',
      priceIdr: 85000,
    })
  );

  return (
    <main data-locale={active}>
      <h1>{dict.title}</h1>
      <p>{dict.subtitle}</p>
      <p>Jadwal pengiriman: {formatZonedDateTime('2026-08-17T03:00:00.000Z', 'WIB')}</p>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd }}
      />
    </main>
  );
}
