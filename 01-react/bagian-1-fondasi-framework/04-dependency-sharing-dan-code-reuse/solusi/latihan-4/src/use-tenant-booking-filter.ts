// File: src/use-tenant-booking-filter.ts
import { useState } from 'react';

export interface TenantBooking {
  readonly bookingId: string;
  readonly tenantSlug: string;
  readonly customerName: string;
}

export function useTenantBookingFilter(
  tenantSlug: string,
  allBookings: readonly TenantBooking[],
) {
  const [prevTenant, setPrevTenant] = useState(tenantSlug);
  const [query, setQuery] = useState('');

  // Reset filter otomatis saat tenant berganti (BR-01) tanpa useEffect ekstra
  if (prevTenant !== tenantSlug) {
    setPrevTenant(tenantSlug);
    setQuery('');
  }

  const normalized = query.trim().toLowerCase();
  const visibleBookings = allBookings.filter((booking) => {
    if (booking.tenantSlug !== tenantSlug) return false;
    return normalized.length === 0 || booking.customerName.toLowerCase().includes(normalized);
  });

  return {
    query,
    setQuery,
    visibleBookings,
  };
}
