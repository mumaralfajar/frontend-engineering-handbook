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
    title: 'NusaMarket — Katalog Produk Lokal Kurasi',
    subtitle: 'Belanja produk UMKM Nusantara langsung dari pengrajin terverifikasi.',
  },
  en: {
    title: 'NusaMarket — Curated Indonesian Artisan Marketplace',
    subtitle: 'Shop authentic Indonesian craft and specialty products.',
  },
};

export function isSupportedLocale(value: string | undefined): value is AppLocale {
  return value === 'id' || value === 'en';
}

export function getDictionary(locale: AppLocale): Record<string, string> {
  return DICTIONARIES[locale];
}

export function buildHreflangAlternates(
  baseUrl = 'https://nusamarket.test',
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

export function formatZonedDateTime(isoString: string, zone: IndonesiaZone): string {
  const formatted = new Intl.DateTimeFormat('id-ID', {
    timeZone: ZONE_MAP[zone],
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(isoString));
  return `${formatted} ${zone}`;
}
