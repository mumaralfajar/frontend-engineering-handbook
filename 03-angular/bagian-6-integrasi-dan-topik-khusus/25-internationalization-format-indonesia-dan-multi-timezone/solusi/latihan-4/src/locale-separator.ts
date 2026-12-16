// File: src/locale-separator.ts
export interface LocaleSeparators {
  readonly group: string;
  readonly decimal: string;
}

export function resolveLocaleNumberSeparator(
  locale: 'id-ID' | 'en-US'
): LocaleSeparators {
  const parts = new Intl.NumberFormat(locale).formatToParts(1234.5);
  return {
    group: parts.find((p) => p.type === 'group')?.value ?? '.',
    decimal: parts.find((p) => p.type === 'decimal')?.value ?? ',',
  };
}
