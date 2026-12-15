// File: src/components/booking-list.tsx
import type { ReactNode } from 'react';

export interface BookingEntry {
  readonly bookingId: string;
  readonly customerName: string;
  readonly serviceName: string;
  readonly status: 'waiting' | 'checked-in';
}

export interface BookingListProps {
  readonly items: readonly BookingEntry[];
  readonly onCheckIn: (bookingId: string) => void;
  readonly renderBadge?: ((item: BookingEntry) => ReactNode) | undefined;
}

export function BookingList({ items, onCheckIn, renderBadge }: BookingListProps) {
  return (
    <ul>
      {items.map((item) => (
        <li key={item.bookingId} className="booking-row" data-booking-id={item.bookingId}>
          <div>
            <strong>{item.customerName}</strong> — {item.serviceName}{' '}
            {renderBadge !== undefined ? renderBadge(item) : null}
          </div>
          <div>
            <input
              type="text"
              aria-label={`Catatan resepsionis untuk ${item.customerName}`}
              placeholder="Catatan..."
            />{' '}
            {item.status === 'waiting' ? (
              <button type="button" onClick={() => onCheckIn(item.bookingId)}>
                Check-in
              </button>
            ) : (
              <span>Sudah check-in</span>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}
