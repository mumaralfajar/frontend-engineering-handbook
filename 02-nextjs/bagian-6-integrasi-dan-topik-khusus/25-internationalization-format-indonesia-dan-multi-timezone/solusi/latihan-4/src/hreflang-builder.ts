// File: src/hreflang-builder.ts

export function buildHreflangAlternates(baseUrl: string, pathname = '') {
  const clean = pathname.startsWith('/') ? pathname : `/${pathname}`;
  const suffix = clean === '/' ? '' : clean;
  return {
    canonical: `${baseUrl}/id${suffix}`,
    languages: {
      'id-ID': `${baseUrl}/id${suffix}`,
      'en-US': `${baseUrl}/en${suffix}`,
      'x-default': `${baseUrl}/id${suffix}`,
    },
  };
}
