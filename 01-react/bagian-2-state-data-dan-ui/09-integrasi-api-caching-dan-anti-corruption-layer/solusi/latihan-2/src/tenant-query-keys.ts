// File: src/tenant-query-keys.ts
export const tenantBookingKeys = {
  tenant: (slug: string) => ['tenant', slug] as const,
  list: (slug: string, page: number) => ['tenant', slug, 'bookings', { page }] as const,
  detail: (slug: string, id: string) => ['tenant', slug, 'bookings', id] as const,
};
