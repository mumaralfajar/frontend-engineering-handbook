// File: src/entities/booking/ui/booking-row.tsx
import type { ReactNode } from 'react';
import { formatRupiah } from '../../../shared/lib/index.ts';
import type { Booking } from '../model/booking.ts';

export function BookingRow({
  booking,
  actionSlot,
}: {
  booking: Booking;
  actionSlot?: ReactNode;
}) {
  return (
    <li>
      <strong>{booking.id}</strong> — {booking.customerName} · {formatRupiah(booking.totalRupiah)} ·{' '}
      <span data-testid={`fsd-status-${booking.id}`}>{booking.status}</span> {actionSlot}
    </li>
  );
}
