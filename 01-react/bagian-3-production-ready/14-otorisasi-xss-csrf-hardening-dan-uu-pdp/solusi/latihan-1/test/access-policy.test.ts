// File: test/access-policy.test.ts
import { describe, expect, it } from 'vitest';
import { canAccessBooking } from '../src/access-policy.ts';

describe('Latihan 1 · canAccessBooking', () => {
  it('menolak akses lintas tenant meski OWNER dan mematuhi hierarki peran', () => {
    expect(
      canAccessBooking({
        actorRole: 'OWNER',
        actorTenant: 'salon-melati',
        bookingTenant: 'klinik-sehat',
        requiredRole: 'STAFF',
      }),
    ).toBe(false);

    expect(
      canAccessBooking({
        actorRole: 'ADMIN',
        actorTenant: 'salon-melati',
        bookingTenant: 'salon-melati',
        requiredRole: 'STAFF',
      }),
    ).toBe(true);

    expect(
      canAccessBooking({
        actorRole: 'OWNER',
        actorTenant: '',
        bookingTenant: '',
        requiredRole: 'STAFF',
      }),
    ).toBe(false);
  });
});
