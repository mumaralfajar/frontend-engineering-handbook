// File: src/deferred-booking-list.tsx
import { useDeferredValue, useMemo, useState } from 'react';

const BIG_BOOKINGS = Array.from({ length: 500 }, (_, index) => ({
  id: `BK-${String(index + 1).padStart(3, '0')}`,
  customer: index === 42 ? 'Nadia Kusuma' : `Pelanggan #${index + 1}`,
}));

export function DeferredBookingList() {
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query);
  const isStale = query !== deferredQuery;

  const filtered = useMemo(() => {
    const q = deferredQuery.trim().toLowerCase();
    if (!q) {
      return BIG_BOOKINGS.slice(0, 20);
    }
    return BIG_BOOKINGS.filter(
      (item) =>
        item.customer.toLowerCase().includes(q) || item.id.toLowerCase().includes(q),
    );
  }, [deferredQuery]);

  return (
    <div>
      <label htmlFor="deferred-search">Cari dari 500 antrean</label>
      <input
        id="deferred-search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <ul data-stale={String(isStale)}>
        {filtered.map((item) => (
          <li key={item.id}>
            {item.id} — {item.customer}
          </li>
        ))}
      </ul>
    </div>
  );
}
