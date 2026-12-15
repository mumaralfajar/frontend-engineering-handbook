// File: test/sw-strategy.test.ts
import { describe, expect, it } from 'vitest';
import { resolveSwStrategy } from '../src/sw-strategy';

describe('Latihan 2 — Klasifikasi Strategi Service Worker', () => {
  it('memaksa network-only pada rute autentikasi dan non-GET', () => {
    expect(resolveSwStrategy('/api/auth/session', 'GET')).toBe('network-only');
    expect(resolveSwStrategy('/checkout/step-2', 'GET')).toBe('network-only');
    expect(resolveSwStrategy('/produk', 'POST')).toBe('network-only');
    expect(resolveSwStrategy('/_next/static/chunk.js', 'GET')).toBe('cache-first');
    expect(resolveSwStrategy('/', 'GET')).toBe('network-first');
  });
});
