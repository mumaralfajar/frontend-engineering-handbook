// File: src/w3c-trace.ts
export function formatTraceparent(traceId: string, spanId: string): string {
  return `00-${traceId.padStart(32, '0').slice(0, 32)}-${spanId.padStart(16, '0').slice(0, 16)}-01`;
}

export function extractTraceId(header: string): string | null {
  const m = /^00-([0-9a-f]{32})-[0-9a-f]{16}-[0-9a-f]{2}$/i.exec(header.trim());
  return m?.[1]?.toLowerCase() ?? null;
}
