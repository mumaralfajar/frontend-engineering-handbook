// File: src/features/checkin-booking/ui/checkin-button.tsx
import type { Booking } from '../../../entities/booking/index.ts';

export function CheckinButton({
  booking,
  onCheckin,
}: {
  booking: Booking;
  onCheckin: (id: string) => void;
}) {
  return (
    <button
      type="button"
      disabled={booking.status === 'CHECKIN'}
      onClick={() => onCheckin(booking.id)}
    >
      Check-in {booking.id}
    </button>
  );
}
