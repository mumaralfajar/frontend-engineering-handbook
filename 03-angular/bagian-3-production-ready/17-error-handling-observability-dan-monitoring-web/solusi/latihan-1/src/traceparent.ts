// File: src/traceparent.ts
export function buildW3cTraceparent(traceId: string, spanId: string): string {
  return `00-${traceId}-${spanId}-01`;
}

export function isValidW3cTraceparent(header: string): boolean {
  return /^00-[0-9a-f]{32}-[0-9a-f]{16}-0[01]$/.test(header);
}
