// File: src/server/dal/runtime-config-dal.ts
import 'server-only';

export interface NusaMarketRuntimeConfig {
  readonly appEnv: 'development' | 'staging' | 'production' | 'test';
  readonly databaseUrl: string;
  readonly redisUrl: string;
}

export function loadNusaMarketRuntimeConfig(
  env: Record<string, string | undefined> = process.env
): NusaMarketRuntimeConfig {
  const leaks = Object.keys(env).filter((k) =>
    /^NEXT_PUBLIC_.*(SECRET|TOKEN|KEY|PASSWORD)/i.test(k)
  );
  if (leaks.length > 0) {
    throw new Error(`Dilarang memakai NEXT_PUBLIC_* untuk rahasia: ${leaks.join(', ')}`);
  }

  const appEnv = (env.APP_ENV ?? env.NODE_ENV ?? 'development') as NusaMarketRuntimeConfig['appEnv'];
  const databaseUrl = env.DATABASE_URL?.trim() || 'postgres://localhost:5432/nusamarket_dev';
  const redisUrl = env.REDIS_URL?.trim() || 'redis://localhost:6379';

  return Object.freeze({ appEnv, databaseUrl, redisUrl });
}
