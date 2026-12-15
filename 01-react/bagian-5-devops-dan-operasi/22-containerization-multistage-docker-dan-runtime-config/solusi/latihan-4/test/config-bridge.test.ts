// File: test/config-bridge.test.ts
import { describe, expect, it } from 'vitest';
import { resolveApiBaseUrl } from '../src/config-bridge.ts';

describe('Latihan 4 — Migrasi Build-Time VITE_* ke Runtime env.js', () => {
  it('memprioritaskan runtime __ENV__ di atas nilai legacy VITE_API_URL', () => {
    const resolved = resolveApiBaseUrl(
      { apiBaseUrl: 'https://prod-api.antrerapi.test/' },
      'https://stale-build-time.antrerapi.test',
    );

    expect(resolved).toEqual({
      apiBaseUrl: 'https://prod-api.antrerapi.test',
      source: 'runtime-env',
    });
  });

  it('masih mendukung fallback legacy selama masa transisi', () => {
    const resolved = resolveApiBaseUrl(undefined, 'https://legacy-api.antrerapi.test/');
    expect(resolved).toEqual({
      apiBaseUrl: 'https://legacy-api.antrerapi.test',
      source: 'build-fallback',
    });
  });
});
