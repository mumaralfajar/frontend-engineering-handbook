// File: src/api/capstone-query-keys.ts
import type { TenantSlug } from '../domain/antrerapi-data.ts';

export const capstoneKeys = {
  tenant: (slug: TenantSlug) => ['tenant', slug] as const,
  bookings: (slug: TenantSlug) => ['tenant', slug, 'bookings'] as const,
};
