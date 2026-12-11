// File: src/env-config.ts
export interface PublicClientConfig {
  readonly appName: string;
  readonly apiBaseUrl: string;
}

const SENSITIVE_ENV_NAME =
  /(SECRET|PRIVATE|PASSWORD|API_KEY|TOKEN|SERVICE_ROLE|DATABASE_URL|SIGNING_KEY)/i;

export function assertPublicEnvSafe(envRecord: Readonly<Record<string, unknown>>): void {
  for (const key of Object.keys(envRecord)) {
    if (key.startsWith('VITE_') && SENSITIVE_ENV_NAME.test(key)) {
      throw new Error(
        `Bahaya keamanan build: variabel rahasia "${key}" diawali VITE_ sehingga akan masuk ke bundle browser.`,
      );
    }
  }
}

export function readPublicConfig(envRecord: Readonly<Record<string, unknown>>): PublicClientConfig {
  assertPublicEnvSafe(envRecord);

  const rawName = envRecord.VITE_APP_NAME;
  const rawUrl = envRecord.VITE_API_BASE_URL;

  const appName =
    typeof rawName === 'string' && rawName.trim().length > 0
      ? rawName.trim()
      : 'Frontend Handbook F12';
  const apiBaseUrl =
    typeof rawUrl === 'string' && rawUrl.trim().length > 0
      ? rawUrl.trim()
      : 'https://api.example.com';

  return { appName, apiBaseUrl };
}
