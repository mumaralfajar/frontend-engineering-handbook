// File: scripts/generate-runtime-env.mjs
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const ALLOWED_ENVS = new Set(['development', 'staging', 'production']);
const ALLOWED_TENANT_MODES = new Set(['subdomain', 'path']);
const FORBIDDEN_SECRET_PATTERN = /(SECRET|PRIVATE_KEY|PASSWORD|ACCESS_TOKEN|API_KEY)/i;

export function buildRuntimeEnvPayload(envSource) {
  for (const key of Object.keys(envSource)) {
    if (key.startsWith('ANTRERAPI_') && FORBIDDEN_SECRET_PATTERN.test(key)) {
      throw new Error(`Variabel sensitif '${key}' dilarang masuk ke runtime browser env.js.`);
    }
  }

  const appEnv = envSource.ANTRERAPI_APP_ENV ?? 'development';
  if (!ALLOWED_ENVS.has(appEnv)) {
    throw new Error(`ANTRERAPI_APP_ENV tidak valid: '${appEnv}'.`);
  }

  const apiBaseUrl = envSource.ANTRERAPI_API_BASE_URL ?? 'https://api.antrerapi.test';
  let parsedUrl;
  try {
    parsedUrl = new URL(apiBaseUrl);
  } catch {
    throw new Error(`ANTRERAPI_API_BASE_URL bukan URL valid: '${apiBaseUrl}'.`);
  }
  const isLocal = parsedUrl.hostname === 'localhost' || parsedUrl.hostname === '127.0.0.1';
  if (parsedUrl.protocol !== 'https:' && !(parsedUrl.protocol === 'http:' && isLocal)) {
    throw new Error(`ANTRERAPI_API_BASE_URL wajib HTTPS (kecuali localhost): '${apiBaseUrl}'.`);
  }

  const tenantMode = envSource.ANTRERAPI_TENANT_MODE ?? 'subdomain';
  if (!ALLOWED_TENANT_MODES.has(tenantMode)) {
    throw new Error(`ANTRERAPI_TENANT_MODE tidak valid: '${tenantMode}'.`);
  }

  const releaseVersion = envSource.ANTRERAPI_RELEASE_VERSION ?? '2026.12.0-dev';
  return {
    appEnv,
    apiBaseUrl: parsedUrl.toString().replace(/\/$/, ''),
    tenantMode,
    releaseVersion,
  };
}

export function formatRuntimeEnvScript(payload) {
  return `// File: public/env.js\nwindow.__ENV__ = Object.freeze(${JSON.stringify(payload, null, 2)});\n`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const outIndex = process.argv.indexOf('--out');
  const outPath = outIndex !== -1 && process.argv[outIndex + 1] ? process.argv[outIndex + 1] : 'public/env.js';
  const payload = buildRuntimeEnvPayload(process.env);
  writeFileSync(resolve(process.cwd(), outPath), formatRuntimeEnvScript(payload), 'utf8');
  console.log(`Generated ${outPath} (${payload.appEnv} -> ${payload.apiBaseUrl})`);
}
