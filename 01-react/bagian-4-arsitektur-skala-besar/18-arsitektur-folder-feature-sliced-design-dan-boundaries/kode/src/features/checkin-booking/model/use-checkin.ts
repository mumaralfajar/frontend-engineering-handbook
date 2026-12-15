// File: src/features/checkin-booking/model/use-checkin.ts
import { useState } from 'react';
import type { Booking } from '../../../entities/booking/index.ts';

const INITIAL_BOOKINGS: readonly Booking[] = [
  { id: 'AR-101', customerName: 'Ayu Lestari', totalRupiah: 155000, status: 'MENUNGGU' },
  { id: 'AR-102', customerName: 'Budi Santoso', totalRupiah: 185000, status: 'MENUNGGU' },
];

export function useCheckin() {
  const [bookings, setBookings] = useState<readonly Booking[]>(INITIAL_BOOKINGS);
  const [announcement, setAnnouncement] = useState('');

  function checkin(bookingId: string) {
    setBookings((prev) =>
      prev.map((b) => (b.id === bookingId ? { ...b, status: 'CHECKIN' } : b)),
    );
    setAnnouncement(`Pelanggan ${bookingId} berhasil check-in.`);
  }

  return { bookings, announcement, checkin };
}
