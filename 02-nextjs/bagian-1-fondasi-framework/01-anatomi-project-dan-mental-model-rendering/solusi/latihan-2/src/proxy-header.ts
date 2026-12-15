// File: src/proxy-header.ts
export function resolveRegionHeader(acceptLanguage: string | null): 'ID' | 'EN' {
  if (acceptLanguage && acceptLanguage.toLowerCase().startsWith('en')) {
    return 'EN';
  }
  return 'ID';
}
