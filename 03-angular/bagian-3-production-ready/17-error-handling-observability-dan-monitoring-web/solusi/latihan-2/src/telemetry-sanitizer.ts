// File: src/telemetry-sanitizer.ts
export function sanitizeTelemetryPayload(raw: string): string {
  return raw
    .replace(/\b(\d{4})\d{8}(\d{4})\b/g, '$1********$2')
    .replace(/Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi, 'Bearer [REDACTED]');
}
