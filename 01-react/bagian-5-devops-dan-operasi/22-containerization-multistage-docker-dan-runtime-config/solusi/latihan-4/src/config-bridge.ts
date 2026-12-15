// File: src/config-bridge.ts
export interface LegacyBridgeEnv {
  readonly apiBaseUrl: string;
  readonly source: 'runtime-env' | 'build-fallback';
}

export function resolveApiBaseUrl(
  runtimeEnv: { apiBaseUrl?: unknown } | undefined,
  legacyViteApiUrl: string | undefined,
): LegacyBridgeEnv {
  if (typeof runtimeEnv?.apiBaseUrl === 'string' && runtimeEnv.apiBaseUrl.trim() !== '') {
    return {
      apiBaseUrl: runtimeEnv.apiBaseUrl.trim().replace(/\/$/, ''),
      source: 'runtime-env',
    };
  }

  if (typeof legacyViteApiUrl === 'string' && legacyViteApiUrl.trim() !== '') {
    return {
      apiBaseUrl: legacyViteApiUrl.trim().replace(/\/$/, ''),
      source: 'build-fallback',
    };
  }

  throw new Error('Tidak ada konfigurasi apiBaseUrl di runtime __ENV__ maupun fallback Vite.');
}
