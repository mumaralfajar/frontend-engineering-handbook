// File: src/booking-page-list.tsx
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';

export function BookingPageList() {
  const [page, setPage] = useState(1);

  const query = useQuery({
    queryKey: ['demo-bookings', { page }],
    staleTime: 30_000,
    queryFn: async ({ signal }) => {
      const res = await fetch(`https://api.antrerapi.test/demo?page=${page}`, { signal });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      return (await res.json()) as { items: string[] };
    },
  });

  return (
    <div>
      <button type="button" onClick={() => setPage(2)}>
        Ke halaman 2
      </button>
      <button type="button" onClick={() => setPage(1)}>
        Ke halaman 1
      </button>
      <ul>
        {query.data?.items.map((row) => (
          <li key={row}>{row}</li>
        ))}
      </ul>
    </div>
  );
}
