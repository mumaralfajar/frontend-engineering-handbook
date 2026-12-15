// File: src/api/booking-query-keys.ts
export type TenantSlug = 'salon-melati.antrerapi.test' | 'klinik-sehat.antrerapi.test';

export const bookingKeys = {
  all: ['antrerapi'] as const,
  tenant: (tenantSlug: TenantSlug) => ['antrerapi', 'tenant', tenantSlug] as const,
  lists: (tenantSlug: TenantSlug) => ['antrerapi', 'tenant', tenantSlug, 'bookings'] as const,
  list: (tenantSlug: TenantSlug, page: number) =>
    ['antrerapi', 'tenant', tenantSlug, 'bookings', { page }] as const,
};
