// File: src/runtime-env-validator.ts
export interface ValidatedEnv {
  readonly appEnv: 'development' | 'staging' | 'production';
  readonly apiBaseUrl: string;
  readonly tenantMode: 'subdomain' | 'path';
}

export function validateRuntimeEnv(input: unknown): ValidatedEnv {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    throw new Error('Runtime env wajib berupa objek.');
  }

  const record = input as Record<string, unknown>;
  const appEnv = record.appEnv;
  if (appEnv !== 'development' && appEnv !== 'staging' && appEnv !== 'production') {
    throw new Error('appEnv tidak valid.');
  }

  if (typeof record.apiBaseUrl !== 'string') {
    throw new Error('apiBaseUrl wajib bertipe string.');
  }
  const url = new URL(record.apiBaseUrl);
  const isLocal = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && isLocal)) {
    throw new Error('apiBaseUrl non-localhost wajib memakai HTTPS.');
  }

  const tenantMode = record.tenantMode;
  if (tenantMode !== 'subdomain' && tenantMode !== 'path') {
    throw new Error('tenantMode wajib subdomain atau path.');
  }

  return Object.freeze({
    appEnv,
    apiBaseUrl: url.toString().replace(/\/$/, ''),
    tenantMode,
  });
}
