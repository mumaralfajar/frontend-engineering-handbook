// File: src/url-filter.ts
export function buildCategoryQuery(category: string, search?: string): string {
  const params = new URLSearchParams();
  if (category && category !== 'semua') params.set('category', category);
  if (search && search.trim()) params.set('q', search.trim());
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}
