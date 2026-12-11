// File: src/env-auditor.ts
export interface ParsedClientEnv {
  readonly appTitle: string;
  readonly apiOrigin: string;
  readonly enableAnalytics: boolean;
}

const SECRET_ENV_PATTERN = /(SECRET|API_KEY|PASSWORD|PRIVATE|TOKEN|DATABASE_URL)/i;

export function detectLeakedViteSecrets(rawEnv: Readonly<Record<string, unknown>>): string[] {
  return Object.keys(rawEnv).filter(
    (key) => key.startsWith('VITE_') && SECRET_ENV_PATTERN.test(key),
  );
}

export function parseClientEnv(rawEnv: Readonly<Record<string, unknown>>): ParsedClientEnv {
  const leaks = detectLeakedViteSecrets(rawEnv);
  if (leaks.length > 0) {
    throw new Error(`Dilarang mengekspos variabel sensitif ke client: ${leaks.join(', ')}`);
  }

  const rawOrigin = rawEnv.VITE_API_ORIGIN;
  if (typeof rawOrigin !== 'string' || rawOrigin.trim().length === 0 || /\s/.test(rawOrigin.trim())) {
    throw new TypeError('VITE_API_ORIGIN wajib berupa URL http/https yang valid.');
  }
  let parsedUrl: URL;
  try {
    parsedUrl = new URL(rawOrigin.trim());
  } catch {
    throw new TypeError('VITE_API_ORIGIN wajib berupa URL http/https yang valid.');
  }
  if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
    throw new TypeError('VITE_API_ORIGIN wajib menggunakan skema http atau https.');
  }

  const rawTitle = rawEnv.VITE_APP_TITLE;
  const appTitle =
    typeof rawTitle === 'string' && rawTitle.trim().length > 0 ? rawTitle.trim() : 'Aplikasi Web';

  const enableAnalytics = rawEnv.VITE_ENABLE_ANALYTICS === 'true';
  return {
    appTitle,
    apiOrigin: rawOrigin.trim(),
    enableAnalytics,
  };
}
