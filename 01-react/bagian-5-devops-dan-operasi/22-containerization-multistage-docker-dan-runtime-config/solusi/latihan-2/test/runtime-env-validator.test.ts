// File: test/runtime-env-validator.test.ts
import { describe, expect, it } from 'vitest';
import { validateRuntimeEnv } from '../src/runtime-env-validator.ts';

describe('Latihan 2 — Validator Runtime Env', () => {
  it('menghapus trailing slash dan membekukan objek runtime env', () => {
    const env = validateRuntimeEnv({
      appEnv: 'production',
      apiBaseUrl: 'https://api.antrerapi.test/',
      tenantMode: 'subdomain',
    });

    expect(env.apiBaseUrl).toBe('https://api.antrerapi.test');
    expect(Object.isFrozen(env)).toBe(true);
  });

  it('menolak URL HTTP di luar localhost', () => {
    expect(() =>
      validateRuntimeEnv({
        appEnv: 'production',
        apiBaseUrl: 'http://api.antrerapi.test',
        tenantMode: 'path',
      }),
    ).toThrow(/HTTPS/i);
  });
});
