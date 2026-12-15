// File: src/lib/telemetry.ts
const PII_KEYS = new Set(['email', 'nik', 'cookie', 'authorization', 'token']);

export function createTraceparent(traceIdHex: string, spanIdHex: string): string {
  const trace = traceIdHex.toLowerCase().padStart(32, '0').slice(0, 32);
  const span = spanIdHex.toLowerCase().padStart(16, '0').slice(0, 16);
  return `00-${trace}-${span}-01`;
}

export function parseTraceparent(header: string | null): {
  readonly traceId: string;
  readonly spanId: string;
} | null {
  if (!header) return null;
  const match = /^00-([0-9a-f]{32})-([0-9a-f]{16})-[0-9a-f]{2}$/i.exec(header.trim());
  if (!match || !match[1] || !match[2]) return null;
  return { traceId: match[1].toLowerCase(), spanId: match[2].toLowerCase() };
}

export function redactTelemetryPayload<T extends Record<string, unknown>>(
  payload: T,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(payload)) {
    out[k] = PII_KEYS.has(k.toLowerCase()) ? '[REDACTED_UU_PDP]' : v;
  }
  return out;
}
