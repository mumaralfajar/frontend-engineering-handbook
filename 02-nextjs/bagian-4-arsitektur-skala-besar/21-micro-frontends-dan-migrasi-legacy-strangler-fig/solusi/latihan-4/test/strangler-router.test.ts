// File: test/strangler-router.test.ts
import { describe, expect, it } from 'vitest';
import { routeWithStrangler } from '../src/strangler-router';

describe('Latihan 4 — Strangler Fig & Rollback', () => {
  it('mengarahkan rute termigrasi dan kembali ke legacy saat di-rollback', () => {
    expect(routeWithStrangler('/products/kopi', ['/products'])).toBe('app-router');
    expect(routeWithStrangler('/products/kopi', [])).toBe('legacy');
  });
});
