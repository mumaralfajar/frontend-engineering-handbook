// File: test/nginx-cache.test.ts
import { describe, expect, it } from 'vitest';
import { resolveNginxCacheHeader } from '../src/nginx-cache.js';

describe('Latihan 2 · Nginx Cache-Control Resolver', () => {
  it('menerapkan no-store untuk config.json/index.html dan immutable untuk hashed JS', () => {
    expect(resolveNginxCacheHeader('/config.json')).toContain('no-store');
    expect(resolveNginxCacheHeader('/main-ABC123.js')).toContain('immutable');
  });
});
