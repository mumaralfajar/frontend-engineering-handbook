// File: src/runtime-config-parser.ts
export interface RuntimeConfig {
  readonly apiBaseUrl: string;
  readonly env: 'staging' | 'production';
}

export function parseRuntimeConfig(raw: unknown): RuntimeConfig {
  if (typeof raw !== 'object' || raw === null) {
    throw new Error('Payload /config.json tidak valid.');
  }
  const obj = raw as Record<string, unknown>;
  if (
    typeof obj['apiBaseUrl'] !== 'string' ||
    !obj['apiBaseUrl'].startsWith('https://')
  ) {
    throw new Error('apiBaseUrl wajib HTTPS.');
  }
  if (obj['env'] !== 'staging' && obj['env'] !== 'production') {
    throw new Error('env harus staging atau production.');
  }
  return { apiBaseUrl: obj['apiBaseUrl'], env: obj['env'] };
}
