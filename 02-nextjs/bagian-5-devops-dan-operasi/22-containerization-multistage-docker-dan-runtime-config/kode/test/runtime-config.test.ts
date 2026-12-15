// File: test/runtime-config.test.ts
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  findSensitivePublicEnvKeys,
  loadServerRuntimeConfig,
} from '../src/server/runtime-config';
import {
  InMemorySharedStore,
  ReplicaCacheHandler,
} from '../src/server/redis-cache-handler';
import { GET as healthGet } from '../src/app/api/health/route';

describe('Modul 22 — Containerization & Runtime Config', () => {
  it('memvalidasi konfigurasi multi-stage standalone dan non-root di Dockerfile', () => {
    const dockerfile = fs.readFileSync(
      path.resolve(__dirname, '../Dockerfile'),
      'utf8'
    );
    const nextConfig = fs.readFileSync(
      path.resolve(__dirname, '../next.config.ts'),
      'utf8'
    );

    expect(nextConfig).toContain("output: 'standalone'");
    expect(dockerfile).toContain('AS builder');
    expect(dockerfile).toContain('AS runner');
    expect(dockerfile).toContain('USER nextjs');
    expect(dockerfile).toContain('.next/standalone');
    expect(dockerfile).toContain('CMD ["node", "server.js"]');
  });

  it('memuat konfigurasi runtime server dan menolak NEXT_PUBLIC_* sensitif', () => {
    const config = loadServerRuntimeConfig({
      APP_ENV: 'production',
      DATABASE_URL: 'postgres://nusamarket.test:5432/app',
      REDIS_URL: 'redis://cache.nusamarket.test:6379',
      INTERNAL_API_BASE_URL: 'http://catalog-service:4000',
      PORT: '3000',
    });

    expect(config.appEnv).toBe('production');
    expect(config.port).toBe(3000);
    expect(Object.isFrozen(config)).toBe(true);

    expect(() =>
      loadServerRuntimeConfig({
        DATABASE_URL: 'postgres://nusamarket.test:5432/app',
        REDIS_URL: 'redis://cache.nusamarket.test:6379',
        INTERNAL_API_BASE_URL: 'http://catalog-service:4000',
        NEXT_PUBLIC_PAYMENT_SECRET: 'rahasia',
      })
    ).toThrow(/NEXT_PUBLIC_/);

    expect(
      findSensitivePublicEnvKeys({
        NEXT_PUBLIC_STOREFRONT_ORIGIN: 'https://nusamarket.test',
        NEXT_PUBLIC_API_TOKEN: 'tok-123',
      })
    ).toEqual(['NEXT_PUBLIC_API_TOKEN']);
  });

  it('membagikan invalidasi cache lintas replika melalui ReplicaCacheHandler', async () => {
    const sharedStore = new InMemorySharedStore();
    const podA = new ReplicaCacheHandler(sharedStore);
    const podB = new ReplicaCacheHandler(sharedStore);

    await podA.set('catalog:/produk', { total: 42 }, ['catalog', 'home']);
    expect((await podB.get('catalog:/produk'))?.value).toEqual({ total: 42 });

    const cleared = await podB.revalidateTag('catalog');
    expect(cleared).toBe(1);
    expect(await podA.get('catalog:/produk')).toBeNull();
  });

  it('endpoint /api/health mengembalikan status ok dengan Cache-Control no-store', async () => {
    const response = await healthGet();
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(body.status).toBe('ok');
    expect(body.service).toBe('nusamarket-web');
  });
});
