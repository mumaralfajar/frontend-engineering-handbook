// File: src/app.tsx
import { useRef, useState } from 'react';
import { BookingList, type BookingEntry } from './components/booking-list.tsx';
import { PanelLayout } from './components/panel-layout.tsx';
import { SearchInput } from './components/search-input.tsx';

export const INITIAL_BOOKINGS: readonly BookingEntry[] = [
  { bookingId: 'BK-101', customerName: 'Siti Rahma', serviceName: 'Potong Rambut', status: 'waiting' },
  { bookingId: 'BK-102', customerName: 'Budi Santoso', serviceName: 'Creambath', status: 'waiting' },
];

export function App({ initialItems = INITIAL_BOOKINGS }: { readonly initialItems?: readonly BookingEntry[] }) {
  const [items, setItems] = useState<readonly BookingEntry[]>(initialItems);
  const [query, setQuery] = useState('');
  const searchInputRef = useRef<HTMLInputElement>(null);

  const filtered = items.filter((item) => {
    const q = query.trim().toLowerCase();
    return q.length === 0 || item.customerName.toLowerCase().includes(q) || item.serviceName.toLowerCase().includes(q);
  });
  const pendingCount = items.filter((item) => item.status === 'waiting').length;

  const handleCheckIn = (bookingId: string) => {
    setItems((prev) =>
      prev.map((entry) => (entry.bookingId === bookingId ? { ...entry, status: 'checked-in' } : entry)),
    );
  };

  return (
    <main>
      <PanelLayout
        title="Antrean Cabang Hari Ini"
        pendingCount={pendingCount}
        isEmpty={filtered.length === 0}
        actions={
          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'end' }}>
            <SearchInput
              ref={searchInputRef}
              id="booking-search"
              label="Cari antrean"
              value={query}
              onChange={setQuery}
            />
            <button type="button" onClick={() => searchInputRef.current?.focus()}>
              Fokus Cari
            </button>
          </div>
        }
        emptyState={<p data-testid="empty-state">Tidak ada jadwal booking yang cocok.</p>}
      >
        <BookingList
          items={filtered}
          onCheckIn={handleCheckIn}
          renderBadge={(item) => <span>[{item.status === 'waiting' ? 'Menunggu' : 'Hadir'}]</span>}
        />
      </PanelLayout>
    </main>
  );
}
