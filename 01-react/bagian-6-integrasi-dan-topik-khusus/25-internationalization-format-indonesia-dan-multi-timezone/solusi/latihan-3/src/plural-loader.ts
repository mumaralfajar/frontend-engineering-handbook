// File: src/plural-loader.ts
export type Locale = 'id' | 'en';

export function formatSlotCount(locale: Locale, count: number): string {
  const category = new Intl.PluralRules(locale).select(count);
  if (locale === 'id') {
    return `${count} slot tersedia`;
  }
  return category === 'one' ? `${count} slot available` : `${count} slots available`;
}

export async function loadLocaleChunk(
  locale: Locale,
  loaders: Record<Locale, () => Promise<Record<string, string>>>,
): Promise<Record<string, string>> {
  return loaders[locale]();
}
