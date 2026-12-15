// File: src/app.tsx
import { useEffect, useState } from 'react';

interface BookingRow {
  id: string;
  customerName: string;
  status: 'MENUNGGU' | 'CHECKIN';
}

const INITIAL_ROWS: readonly BookingRow[] = [
  { id: 'AR-101', customerName: 'Ayu Lestari', status: 'MENUNGGU' },
  { id: 'AR-102', customerName: 'Budi Santoso', status: 'MENUNGGU' },
];

export function App() {
  const [rows, setRows] = useState<readonly BookingRow[]>(INITIAL_ROWS);
  const [announcement, setAnnouncement] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    fetch('/v1/bookings', { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) return;
        const payload = (await res.json()) as { items?: BookingRow[] };
        if (Array.isArray(payload.items) && payload.items.length > 0) {
          setRows(payload.items);
        }
      })
      .catch(() => {
        // Fallback ke INITIAL_ROWS saat mode offline atau unit test komponen murni.
      });
    return () => controller.abort();
  }, []);

  function handleCheckin(id: string) {
    setRows((prev) =>
      prev.map((row) => (row.id === id ? { ...row, status: 'CHECKIN' } : row)),
    );
    setAnnouncement(`Pelanggan ${id} berhasil check-in.`);
  }

  return (
    <div className="app-shell">
      <header>
        <h1>AntreRapi Console · Modul 16 E2E &amp; CI Gates</h1>
      </header>
      <main>
        <section className="panel" aria-labelledby="e2e-board-heading">
          <h2 id="e2e-board-heading">Antrean Outlet</h2>
          <ul>
            {rows.map((row) => (
              <li key={row.id}>
                <strong>{row.id}</strong> — {row.customerName} ·{' '}
                <span data-testid={`e2e-status-${row.id}`}>{row.status}</span>{' '}
                <button
                  type="button"
                  disabled={row.status === 'CHECKIN'}
                  onClick={() => handleCheckin(row.id)}
                >
                  Check-in {row.id}
                </button>
              </li>
            ))}
          </ul>
          <p role="status" className={announcement ? 'success-banner' : undefined}>
            {announcement}
          </p>
        </section>
      </main>
    </div>
  );
}
