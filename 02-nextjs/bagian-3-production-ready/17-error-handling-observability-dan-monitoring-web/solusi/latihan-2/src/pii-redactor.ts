// File: src/pii-redactor.ts
const SENSITIVE = new Set(['email', 'nik', 'authorization', 'cookie']);

export function redactTelemetryRecord(record: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(record).map(([k, v]) => [k, SENSITIVE.has(k.toLowerCase()) ? '[REDACTED]' : v]),
  );
}
