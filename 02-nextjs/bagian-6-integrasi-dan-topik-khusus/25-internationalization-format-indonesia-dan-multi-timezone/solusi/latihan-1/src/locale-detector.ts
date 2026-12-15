// File: src/locale-detector.ts

export type AppLocale = 'id' | 'en';

export function detectPreferredLocale(
  cookieLocale?: string,
  acceptLanguage?: string
): AppLocale {
  if (cookieLocale === 'id' || cookieLocale === 'en') return cookieLocale;
  if (acceptLanguage?.toLowerCase().startsWith('en')) return 'en';
  return 'id';
}
