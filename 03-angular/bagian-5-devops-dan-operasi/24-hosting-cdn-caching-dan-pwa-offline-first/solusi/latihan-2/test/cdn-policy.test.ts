// File: test/cdn-policy.test.ts
import { describe, expect, it } from 'vitest';
import { resolveCdnCachePolicy } from '../src/cdn-policy.js';

describe('Latihan 2 · CDN Cache Policy', () => {
  it('menghindari caching bersama pada API PII dan memaksimalkan cache bundle hashed', () => {
    expect(resolveCdnCachePolicy('hashed-bundle')).toContain('immutable');
    expect(resolveCdnCachePolicy('pii-api')).toBe('private, no-store');
  });
});
