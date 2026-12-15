// File: src/widgets/queue-board/ui/queue-board.tsx
import { BookingRow } from '../../../entities/booking/index.ts';
import { CheckinButton, useCheckin } from '../../../features/checkin-booking/index.ts';

export function QueueBoard() {
  const { bookings, announcement, checkin } = useCheckin();

  return (
    <section className="panel" aria-labelledby="fsd-board-heading">
      <h2 id="fsd-board-heading">Papan Antrean (Widget FSD)</h2>
      <ul>
        {bookings.map((booking) => (
          <BookingRow
            key={booking.id}
            booking={booking}
            actionSlot={<CheckinButton booking={booking} onCheckin={checkin} />}
          />
        ))}
      </ul>
      {announcement ? (
        <p role="status" className="success-banner">
          {announcement}
        </p>
      ) : null}
    </section>
  );
}
