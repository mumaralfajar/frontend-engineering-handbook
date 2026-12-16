// File: src/server/db/pool-singleton.ts

export interface DbPoolConfig {
  connectionString: string;
  maxConnections: number;
}

const DEFAULT_LOCAL_POSTGRES =
  'postgres://postgres:postgres@localhost:55433/nusamarket';

const globalForDb = globalThis as typeof globalThis & {
  __nusaMarketPool?: DbPoolConfig;
};

export function getDbPoolConfig(
  env: Record<string, string | undefined> = process.env
): DbPoolConfig {
  if (!globalForDb.__nusaMarketPool) {
    globalForDb.__nusaMarketPool = {
      connectionString: env.DATABASE_URL?.trim() || DEFAULT_LOCAL_POSTGRES,
      maxConnections: Number(env.DB_MAX_CONNECTIONS ?? '10'),
    };
  }
  return globalForDb.__nusaMarketPool;
}
