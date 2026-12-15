// File: src/legacy-css-audit.ts
export function detectLegacyCssInJsPatterns(source: string): string[] {
  const warnings: string[] = [];
  if (source.includes('ServerStyleSheet')) {
    warnings.push('Ganti ServerStyleSheet dengan Tailwind CSS 4.3 statis via @tailwindcss/postcss.');
  }
  if (source.includes('_document')) {
    warnings.push('Pindahkan font dan theme init dari _document.tsx ke app/layout.tsx.');
  }
  return warnings;
}
