// File: src/runtime-parser.ts

export interface ParsedRuntimeConfig {
  readonly databaseUrl: string;
  readonly redisUrl: string;
  readonly port: number;
}

export function parseRuntimeConfig(
  env: Record<string, string | undefined>
): ParsedRuntimeConfig {
  const databaseUrl = env.DATABASE_URL?.trim();
  if (!databaseUrl) {
    throw new Error('Missing required runtime env: DATABASE_URL');
  }
  const redisUrl = env.REDIS_URL?.trim();
  if (!redisUrl) {
    throw new Error('Missing required runtime env: REDIS_URL');
  }

  const rawPort = env.PORT?.trim() ?? '3000';
  const port = Number(rawPort);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`Invalid runtime env PORT: ${rawPort}`);
  }

  return Object.freeze({ databaseUrl, redisUrl, port });
}
