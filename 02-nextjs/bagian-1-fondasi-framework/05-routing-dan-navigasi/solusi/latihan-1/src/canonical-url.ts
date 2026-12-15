// File: src/canonical-url.ts
export function stripTrackingParams(urlString: string): string {
  const url = new URL(urlString);
  for (const key of [...url.searchParams.keys()]) {
    if (key.startsWith('utm_') || key === 'fbclid') {
      url.searchParams.delete(key);
    }
  }
  return url.toString();
}
