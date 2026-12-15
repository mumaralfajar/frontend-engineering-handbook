// File: src/trace-client.ts
function randomHex(byteCount: number): string {
  const bytes = new Uint8Array(byteCount);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function createTraceparentHeader(): string {
  return `00-${randomHex(16)}-${randomHex(8)}-01`;
}

export async function fetchWithTraceparent(url: string, traceparent = createTraceparentHeader()) {
  const res = await fetch(url, {
    headers: { traceparent },
  });
  return { status: res.status, traceparent };
}
