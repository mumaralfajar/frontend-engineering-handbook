// File: src/observability/traceparent.ts
const TRACEPARENT_PATTERN = /^00-[0-9a-f]{32}-[0-9a-f]{16}-[0-9a-f]{2}$/;

function randomHex(byteCount: number): string {
  const bytes = new Uint8Array(byteCount);
  crypto.getRandomValues(bytes);
  let out = '';
  for (const b of bytes) {
    out += b.toString(16).padStart(2, '0');
  }
  return out;
}

export function createTraceparent(): string {
  const traceId = randomHex(16);
  const spanId = randomHex(8);
  return `00-${traceId}-${spanId}-01`;
}

export function isValidTraceparent(value: string): boolean {
  return TRACEPARENT_PATTERN.test(value);
}

export async function tracedFetch(
  url: string,
  {
    tenantSlug,
    traceparent = createTraceparent(),
    init = {},
  }: {
    tenantSlug: string;
    traceparent?: string;
    init?: RequestInit;
  },
): Promise<{ response: Response; traceparent: string }> {
  const headers = new Headers(init.headers);
  headers.set('traceparent', traceparent);
  headers.set('X-Tenant-Slug', tenantSlug);

  const response = await fetch(url, {
    ...init,
    headers,
  });

  return { response, traceparent };
}
