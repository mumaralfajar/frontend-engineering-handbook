// File: src/app/[locale]/page.tsx
import type { Metadata } from 'next';
import {
  SUPPORTED_LOCALES,
  buildHreflangAlternates,
  formatIdr,
  formatZonedDateTime,
  getMessages,
  isSupportedLocale,
  pickClientMessages,
} from '@/lib/i18n';

export function generateStaticParams() {
  return SUPPORTED_LOCALES.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const activeLocale = isSupportedLocale(locale) ? locale : 'id';
  const dict = getMessages(activeLocale);
  return {
    title: dict['hero.title'],
    alternates: buildHreflangAlternates('https://nusamarket.test', '', activeLocale),
  };
}

export default async function LocalizedHomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const activeLocale = isSupportedLocale(locale) ? locale : 'id';
  const fullMessages = getMessages(activeLocale);
  const clientMessages = pickClientMessages(fullMessages, ['nav.home', 'nav.cart']);

  return (
    <main data-locale={activeLocale} data-client-keys={Object.keys(clientMessages).join(',')}>
      <h1>{fullMessages['hero.title']}</h1>
      <p>{fullMessages['hero.subtitle']}</p>
      <p>Harga contoh: {formatIdr(85000, activeLocale)}</p>
      <p>Jadwal kirim: {formatZonedDateTime('2026-08-17T03:00:00.000Z', 'WITA')}</p>
      <small>{fullMessages['server.legalNote']}</small>
    </main>
  );
}
