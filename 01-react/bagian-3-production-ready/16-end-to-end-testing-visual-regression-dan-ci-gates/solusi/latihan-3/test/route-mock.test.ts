// File: test/route-mock.test.ts
import { describe, expect, it } from 'vitest';
import { createRouteMockRegistry } from '../src/route-mock.ts';

describe('Latihan 3 · createRouteMockRegistry', () => {
  it('mencocokkan pola URL ke respons deterministik 200/409', () => {
    const registry = createRouteMockRegistry([
      { pattern: '/bookings/AR-102/checkin', response: { status: 409, body: { title: 'Conflict' } } },
      { pattern: '/bookings', response: { status: 200, body: { items: [] } } },
    ]);

    expect(registry.resolve('https://api.antrerapi.test/v1/bookings/AR-102/checkin')?.status).toBe(409);
    expect(registry.resolve('https://api.antrerapi.test/v1/bookings')?.status).toBe(200);
    expect(registry.resolve('https://api.antrerapi.test/v1/unknown')).toBeNull();
  });
});
