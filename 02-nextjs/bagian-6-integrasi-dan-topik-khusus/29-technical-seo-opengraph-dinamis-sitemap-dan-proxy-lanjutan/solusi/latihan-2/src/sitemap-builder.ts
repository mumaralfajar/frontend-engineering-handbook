// File: src/sitemap-builder.ts

export function buildSitemapEntries(baseUrl: string, slugs: string[]) {
  const lastModified = new Date('2026-08-17T00:00:00.000Z');
  return slugs.map((slug) => ({
    url: `${baseUrl}/products/${slug}`,
    lastModified,
    priority: 0.8,
  }));
}
