// File: test/use-tenant-booking-filter.test.ts
import { act, renderHook } from '@testing-library/react';
import { expect, test } from 'vitest';
import { useTenantBookingFilter, type TenantBooking } from '../src/use-tenant-booking-filter.ts';

test('useTenantBookingFilter mengisolasi data tenant dan me-reset query saat tenantSlug berpindah', () => {
  const data: readonly TenantBooking[] = [
    { bookingId: '1', tenantSlug: 'salon-melati', customerName: 'Siti Rahma' },
    { bookingId: '2', tenantSlug: 'klinik-sehat', customerName: 'Dewi Lestari' },
  ];

  const { result, rerender } = renderHook(
    ({ slug }: { readonly slug: string }) => useTenantBookingFilter(slug, data),
    { initialProps: { slug: 'salon-melati' } },
  );

  act(() => {
    result.current.setQuery('Siti');
  });
  expect(result.current.query).toBe('Siti');
  expect(result.current.visibleBookings.map((b) => b.customerName)).toEqual(['Siti Rahma']);

  rerender({ slug: 'klinik-sehat' });
  expect(result.current.query).toBe('');
  expect(result.current.visibleBookings.map((b) => b.customerName)).toEqual(['Dewi Lestari']);
});
