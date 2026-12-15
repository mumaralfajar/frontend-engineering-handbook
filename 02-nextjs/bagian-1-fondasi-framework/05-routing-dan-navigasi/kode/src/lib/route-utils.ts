// File: src/lib/route-utils.ts
export function buildCanonicalUrl(
  baseUrl: string,
  pathname: string,
  rawQuery: Readonly<Record<string, string | undefined>>,
): string {
  const cleanOrigin = baseUrl.replace(/\/$/, '');
  const cleanPath = pathname.startsWith('/') ? pathname : `/${pathname}`;
  const params = new URLSearchParams();

  for (const key of Object.keys(rawQuery).sort()) {
    if (key.startsWith('utm_') || key === 'sort') continue;
    const value = rawQuery[key];
    if (value) params.set(key, value);
  }

  const qs = params.toString();
  return qs ? `${cleanOrigin}${cleanPath}?${qs}` : `${cleanOrigin}${cleanPath}`;
}
