// File: src/lib/i18n.ts

export const SUPPORTED_LOCALES = ['id', 'en'] as const;
export type AppLocale = (typeof SUPPORTED_LOCALES)[number];
export type IndonesiaZone = 'WIB' | 'WITA' | 'WIT';

const ZONE_MAP: Record<IndonesiaZone, string> = {
  WIB: 'Asia/Jakarta',
  WITA: 'Asia/Makassar',
  WIT: 'Asia/Jayapura',
};

const DICTIONARIES: Record<AppLocale, Record<string, string>> = {
  id: {
    'nav.home': 'Beranda',
    'nav.cart': 'Keranjang',
    'hero.title': 'Katalog Kurasi NusaMarket',
    'hero.subtitle': 'Produk UMKM Nusantara dengan pengiriman lintas zona waktu.',
    'server.legalNote': 'Dikelola oleh PT Nusa Niaga Digital di nusamarket.test.',
  },
  en: {
    'nav.home': 'Home',
    'nav.cart': 'Cart',
    'hero.title': 'NusaMarket Curated Catalog',
    'hero.subtitle': 'Indonesian artisan goods shipped across all timezones.',
    'server.legalNote': 'Operated by PT Nusa Niaga Digital at nusamarket.test.',
  },
};

export function isSupportedLocale(value: string | undefined): value is AppLocale {
  return value === 'id' || value === 'en';
}

export function detectPreferredLocale(
  cookieLocale?: string,
  acceptLanguage?: string
): AppLocale {
  if (isSupportedLocale(cookieLocale)) return cookieLocale;
  if (acceptLanguage?.toLowerCase().startsWith('en')) return 'en';
  return 'id';
}

export function getMessages(locale: AppLocale): Record<string, string> {
  return DICTIONARIES[locale];
}

export function pickClientMessages(
  messages: Record<string, string>,
  allowedKeys: string[]
): Record<string, string> {
  const subset: Record<string, string> = {};
  for (const key of allowedKeys) {
    if (key in messages) {
      subset[key] = messages[key]!;
    }
  }
  return subset;
}

export function formatIdr(amount: number, locale: AppLocale = 'id'): string {
  return new Intl.NumberFormat(locale === 'en' ? 'en-ID' : 'id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatZonedDateTime(
  isoString: string,
  zone: IndonesiaZone
): string {
  const date = new Date(isoString);
  const formatted = new Intl.DateTimeFormat('id-ID', {
    timeZone: ZONE_MAP[zone],
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
  return `${formatted} ${zone}`;
}

export function buildHreflangAlternates(
  baseUrl: string,
  pathname = '',
  activeLocale: AppLocale = 'id'
) {
  const cleanPath = pathname.startsWith('/') ? pathname : `/${pathname}`;
  const suffix = cleanPath === '/' ? '' : cleanPath;
  return {
    canonical: `${baseUrl}/${activeLocale}${suffix}`,
    languages: {
      'id-ID': `${baseUrl}/id${suffix}`,
      'en-US': `${baseUrl}/en${suffix}`,
      'x-default': `${baseUrl}/id${suffix}`,
    },
  };
}
