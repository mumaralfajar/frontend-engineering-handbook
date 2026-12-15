// File: src/routes/booking-detail-page.tsx
import { Link, useLoaderData, type LoaderFunctionArgs } from 'react-router';
import { findBookingById, type BookingItem } from '../domain/booking-data.ts';

export function loader({ params }: LoaderFunctionArgs): BookingItem {
  const bookingId = params.bookingId ?? '';
  const found = findBookingById(bookingId);
  if (found === undefined) {
    throw new Response('Booking tidak ditemukan.', { status: 404, statusText: 'Not Found' });
  }
  return found;
}

export function Component() {
  const booking = useLoaderData<BookingItem>();
  const formattedPrice = new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(booking.priceIdr);

  return (
    <article aria-label={`Detail ${booking.bookingId}`}>
      <h2>Detail Booking {booking.bookingId}</h2>
      <p>Pelanggan: {booking.customerName}</p>
      <p>Layanan: {booking.serviceName}</p>
      <p>Staf: {booking.staffName}</p>
      <p data-testid="detail-price">Tarif: {formattedPrice}</p>
      <p data-testid="detail-status">Status: {booking.status}</p>
      <Link to="/bookings">Kembali</Link>
    </article>
  );
}
