// File: src/reorderable-queue.tsx
export interface QueueBooking {
  readonly bookingId: string;
  readonly customerName: string;
}

export function ReorderableQueue({ bookings }: { readonly bookings: readonly QueueBooking[] }) {
  return (
    <ul>
      {bookings.map((booking) => (
        <li key={booking.bookingId}>
          <span>{booking.customerName}</span>{' '}
          <input
            type="text"
            aria-label={`Catatan ${booking.customerName}`}
            placeholder="Catatan lokal..."
          />
        </li>
      ))}
    </ul>
  );
}
