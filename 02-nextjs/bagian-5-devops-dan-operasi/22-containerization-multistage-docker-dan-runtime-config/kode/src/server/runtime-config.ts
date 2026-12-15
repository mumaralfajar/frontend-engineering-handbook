// File: src/server/runtime-config.ts

export interface ServerRuntimeConfig {
  readonly appEnv: 'development' | 'staging' | 'production' | 'test';
  readonly databaseUrl: string;
  readonly redisUrl: string;
  readonly internalApiBaseUrl: string;
  readonly port: number;
}

const VALID_ENVS = new Set(['development', 'staging', 'production', 'test']);
const SENSITIVE_PUBLIC_PATTERN =
  /^NEXT_PUBLIC_.*(SECRET|TOKEN|KEY|PASSWORD|PRIVATE|CREDENTIAL)/i;

export function findSensitivePublicEnvKeys(
  env: Record<string, string | undefined>
): string[] {
  return Object.keys(env).filter((key) => SENSITIVE_PUBLIC_PATTERN.test(key));
}

export function loadServerRuntimeConfig(
  env: Record<string, string | undefined> = process.env
): ServerRuntimeConfig {
  const leaks = findSensitivePublicEnvKeys(env);
  if (leaks.length > 0) {
    throw new Error(
      `Variabel sensitif tidak boleh memakai awalan NEXT_PUBLIC_: ${leaks.join(', ')}`
    );
  }

  const rawEnv = env.APP_ENV ?? env.NODE_ENV ?? 'development';
  if (!VALID_ENVS.has(rawEnv)) {
    throw new Error(`APP_ENV tidak valid: ${rawEnv}`);
  }

  const databaseUrl = env.DATABASE_URL?.trim();
  const redisUrl = env.REDIS_URL?.trim();
  const internalApiBaseUrl = env.INTERNAL_API_BASE_URL?.trim();

  if (!databaseUrl) {
    throw new Error('Variabel runtime wajib DATABASE_URL belum disetel.');
  }
  if (!redisUrl) {
    throw new Error('Variabel runtime wajib REDIS_URL belum disetel.');
  }
  if (!internalApiBaseUrl) {
    throw new Error('Variabel runtime wajib INTERNAL_API_BASE_URL belum disetel.');
  }

  const rawPort = env.PORT?.trim() ?? '3000';
  const port = Number(rawPort);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`PORT tidak valid: ${rawPort}`);
  }

  return Object.freeze({
    appEnv: rawEnv as ServerRuntimeConfig['appEnv'],
    databaseUrl,
    redisUrl,
    internalApiBaseUrl,
    port,
  });
}
