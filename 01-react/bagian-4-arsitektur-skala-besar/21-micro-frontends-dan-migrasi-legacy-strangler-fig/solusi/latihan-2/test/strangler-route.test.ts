// File: test/strangler-route.test.ts
import { describe, expect, it } from 'vitest';
import { resolveStranglerRoute } from '../src/strangler-route.ts';

describe('Latihan 2 · resolveStranglerRoute', () => {
  it('mengarahkan prefix /v2/ untuk tenant canary ke modern dan sisanya ke legacy', () => {
    expect(resolveStranglerRoute('/v2/bookings', 'salon-melati.antrerapi.test', ['salon-melati.antrerapi.test'])).toBe('modern');
    expect(resolveStranglerRoute('/v2/bookings', 'klinik-sehat.antrerapi.test', ['salon-melati.antrerapi.test'])).toBe('legacy');
  });
});
