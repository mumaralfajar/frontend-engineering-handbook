// File: src/app.tsx
import { useState } from 'react';
import { BookingFilterPanel, type ServiceOption } from './components/booking-filter-panel.tsx';
import { LiveQueueTimer } from './components/live-queue-timer.tsx';
import { useNetworkOnlineStatus } from './stores/network-store.ts';

const SERVICES: readonly ServiceOption[] = [
  { id: 'S-1', name: 'Potong Rambut', priceIdr: 85_000 },
  { id: 'S-2', name: 'Creambath Herbal', priceIdr: 120_000 },
];

export function App({ onTimerRefCleanup }: { readonly onTimerRefCleanup?: (() => void) | undefined }) {
  const isOnline = useNetworkOnlineStatus();
  const [showTimer, setShowTimer] = useState(true);

  return (
    <main className="layout">
      <header className="card">
        <h1>AntreRapi Console · Status & Siklus Reaktif</h1>
        <p data-testid="network-badge">Koneksi: {isOnline ? 'Online' : 'Offline'}</p>
        <button type="button" onClick={() => setShowTimer((prev) => !prev)}>
          {showTimer ? 'Sembunyikan Timer' : 'Tampilkan Timer'}
        </button>
      </header>
      <BookingFilterPanel services={SERVICES} />
      {showTimer ? <LiveQueueTimer onRefCleanup={onTimerRefCleanup} /> : null}
    </main>
  );
}
