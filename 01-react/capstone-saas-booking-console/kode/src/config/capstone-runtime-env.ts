// File: src/config/capstone-runtime-env.ts
export type CapstoneAppEnv = 'development' | 'staging' | 'production';
export type CapstoneTenantMode = 'subdomain' | 'path';

export interface CapstoneRuntimeEnv {
  readonly appEnv: CapstoneAppEnv;
  readonly apiBaseUrl: string;
  readonly tenantMode: CapstoneTenantMode;
  readonly releaseVersion: string;
}

export type CapstoneRuntimeEnvResult =
  | { readonly ok: true; readonly env: CapstoneRuntimeEnv }
  | { readonly ok: false; readonly error: string };

declare global {
  interface Window {
    __ENV__?: unknown;
  }
}

const VALID_ENVS: readonly CapstoneAppEnv[] = ['development', 'staging', 'production'];
const VALID_TENANT_MODES: readonly CapstoneTenantMode[] = ['subdomain', 'path'];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function parseCapstoneRuntimeEnv(raw: unknown): CapstoneRuntimeEnvResult {
  if (!isRecord(raw)) {
    return { ok: false, error: 'window.__ENV__ tidak tersedia atau bukan objek.' };
  }

  const appEnv = raw.appEnv;
  if (typeof appEnv !== 'string' || !VALID_ENVS.includes(appEnv as CapstoneAppEnv)) {
    return { ok: false, error: 'appEnv wajib development | staging | production.' };
  }

  const apiBaseUrlRaw = raw.apiBaseUrl;
  if (typeof apiBaseUrlRaw !== 'string' || apiBaseUrlRaw.trim() === '') {
    return { ok: false, error: 'apiBaseUrl wajib diisi.' };
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(apiBaseUrlRaw);
  } catch {
    return { ok: false, error: `apiBaseUrl bukan URL valid: ${apiBaseUrlRaw}` };
  }

  const isLocal = parsedUrl.hostname === 'localhost' || parsedUrl.hostname === '127.0.0.1';
  if (parsedUrl.protocol !== 'https:' && !(parsedUrl.protocol === 'http:' && isLocal)) {
    return { ok: false, error: 'apiBaseUrl wajib HTTPS di luar localhost.' };
  }

  const tenantMode = raw.tenantMode;
  if (typeof tenantMode !== 'string' || !VALID_TENANT_MODES.includes(tenantMode as CapstoneTenantMode)) {
    return { ok: false, error: 'tenantMode wajib subdomain | path.' };
  }

  const releaseVersion =
    typeof raw.releaseVersion === 'string' && raw.releaseVersion.trim() !== ''
      ? raw.releaseVersion.trim()
      : 'unversioned';

  return {
    ok: true,
    env: Object.freeze({
      appEnv: appEnv as CapstoneAppEnv,
      apiBaseUrl: parsedUrl.toString().replace(/\/$/, ''),
      tenantMode: tenantMode as CapstoneTenantMode,
      releaseVersion,
    }),
  };
}

export function getCapstoneRuntimeEnv(): CapstoneRuntimeEnvResult {
  return parseCapstoneRuntimeEnv(typeof window !== 'undefined' ? window.__ENV__ : undefined);
}
