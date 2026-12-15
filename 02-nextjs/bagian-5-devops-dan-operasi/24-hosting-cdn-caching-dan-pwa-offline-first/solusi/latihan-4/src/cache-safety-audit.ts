// File: src/cache-safety-audit.ts

export function assertSafeCacheHeaders(headers: Record<string, string | undefined>): void {
  const normalized: Record<string, string> = {};
  for (const [k, v] of Object.entries(headers)) {
    if (v !== undefined) normalized[k.toLowerCase()] = v.toLowerCase();
  }

  const hasSetCookie = Boolean(normalized['set-cookie']);
  const cacheControl = normalized['cache-control'] ?? '';
  if (hasSetCookie && cacheControl.includes('public')) {
    throw new Error(
      'Bahaya cache poisoning: respons dengan Set-Cookie tidak boleh memakai Cache-Control public.'
    );
  }
}
