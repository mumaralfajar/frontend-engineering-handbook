// File: test/runtime-parser.test.ts
import { describe, expect, it } from 'vitest';
import { parseRuntimeConfig } from '../src/runtime-parser';

describe('Latihan 2 — Parser Runtime Config Fail-Fast', () => {
  it('mengembalikan objek konfigurasi beku saat env valid', () => {
    const cfg = parseRuntimeConfig({
      DATABASE_URL: 'postgres://db.nusamarket.test:5432/prod',
      REDIS_URL: 'redis://redis.nusamarket.test:6379',
      PORT: '8080',
    });
    expect(cfg).toEqual({
      databaseUrl: 'postgres://db.nusamarket.test:5432/prod',
      redisUrl: 'redis://redis.nusamarket.test:6379',
      port: 8080,
    });
    expect(Object.isFrozen(cfg)).toBe(true);
  });

  it('gagal cepat tanpa membocorkan nilai variabel lain saat kosong', () => {
    expect(() =>
      parseRuntimeConfig({
        DATABASE_URL: 'postgres://secret-user:secret-pass@db/prod',
      })
    ).toThrow('Missing required runtime env: REDIS_URL');
  });
});
