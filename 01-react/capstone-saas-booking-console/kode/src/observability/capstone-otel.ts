// File: src/observability/capstone-otel.ts
export function createCapstoneTraceparent(): string {
  const traceBytes = new Uint8Array(16);
  const spanBytes = new Uint8Array(8);
  crypto.getRandomValues(traceBytes);
  crypto.getRandomValues(spanBytes);
  const toHex = (arr: Uint8Array) =>
    Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
  return `00-${toHex(traceBytes)}-${toHex(spanBytes)}-01`;
}

export function isValidCapstoneTraceparent(header: string): boolean {
  return /^00-[0-9a-f]{32}-[0-9a-f]{16}-[0-9a-f]{2}$/.test(header);
}

export function redactCapstoneTelemetry(rawMessage: string): string {
  return rawMessage
    .replace(/\b\d{16}\b/g, '[NIK-DISENSOR]')
    .replace(/\b(?:\+62|0)8\d{7,11}\b/g, '[TELEPON-DISENSOR]')
    .replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, '[EMAIL-DISENSOR]')
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer [TOKEN-DISENSOR]');
}
