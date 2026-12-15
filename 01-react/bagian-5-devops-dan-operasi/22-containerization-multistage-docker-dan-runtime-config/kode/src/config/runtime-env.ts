// File: src/config/runtime-env.ts
export type AppEnv = 'development' | 'staging' | 'production';
export type TenantMode = 'subdomain' | 'path';

export interface RuntimeEnv {
  readonly appEnv: AppEnv;
  readonly apiBaseUrl: string;
  readonly tenantMode: TenantMode;
  readonly releaseVersion: string;
}

export type RuntimeEnvResult =
  | { readonly ok: true; readonly env: RuntimeEnv }
  | { readonly ok: false; readonly error: string };

declare global {
  interface Window {
    __ENV__?: unknown;
  }
}

const VALID_ENVS: readonly AppEnv[] = ['development', 'staging', 'production'];
const VALID_TENANT_MODES: readonly TenantMode[] = ['subdomain', 'path'];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function parseRuntimeEnv(raw: unknown): RuntimeEnvResult {
  if (!isRecord(raw)) {
    return {
      ok: false,
      error: 'Konfigurasi runtime window.__ENV__ tidak ditemukan atau bukan objek.',
    };
  }

  const appEnv = raw.appEnv;
  if (typeof appEnv !== 'string' || !VALID_ENVS.includes(appEnv as AppEnv)) {
    return { ok: false, error: 'Nilai appEnv tidak valid (wajib development | staging | production).' };
  }

  const apiBaseUrlRaw = raw.apiBaseUrl;
  if (typeof apiBaseUrlRaw !== 'string' || apiBaseUrlRaw.trim() === '') {
    return { ok: false, error: 'Nilai apiBaseUrl wajib diisi di runtime env.js.' };
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(apiBaseUrlRaw);
  } catch {
    return { ok: false, error: `Format apiBaseUrl tidak valid: ${apiBaseUrlRaw}` };
  }

  const isLocal = parsedUrl.hostname === 'localhost' || parsedUrl.hostname === '127.0.0.1';
  if (parsedUrl.protocol !== 'https:' && !(parsedUrl.protocol === 'http:' && isLocal)) {
    return { ok: false, error: 'apiBaseUrl wajib menggunakan HTTPS di luar localhost.' };
  }

  const tenantMode = raw.tenantMode;
  if (typeof tenantMode !== 'string' || !VALID_TENANT_MODES.includes(tenantMode as TenantMode)) {
    return { ok: false, error: 'Nilai tenantMode wajib subdomain atau path.' };
  }

  const releaseVersion =
    typeof raw.releaseVersion === 'string' && raw.releaseVersion.trim() !== ''
      ? raw.releaseVersion.trim()
      : 'unversioned';

  return {
    ok: true,
    env: Object.freeze({
      appEnv: appEnv as AppEnv,
      apiBaseUrl: parsedUrl.toString().replace(/\/$/, ''),
      tenantMode: tenantMode as TenantMode,
      releaseVersion,
    }),
  };
}

export function getRuntimeEnv(): RuntimeEnvResult {
  return parseRuntimeEnv(typeof window !== 'undefined' ? window.__ENV__ : undefined);
}
