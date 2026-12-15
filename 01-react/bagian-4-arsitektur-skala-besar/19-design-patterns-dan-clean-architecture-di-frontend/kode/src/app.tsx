// File: src/app.tsx
import { formatRupiah, type PricingTier } from './domain/pricing-strategy.ts';
import { useBookingConsoleFacade } from './hooks/use-booking-console-facade.ts';

export function App() {
  const {
    tier,
    setTier,
    strategyLabel,
    bookings,
    canUndo,
    canRedo,
    rescheduleSlot,
    undo,
    redo,
  } = useBookingConsoleFacade();

  return (
    <div className="app-shell">
      <header>
        <h1>AntreRapi Console · Modul 19 Design Patterns &amp; Clean Architecture</h1>
      </header>
      <main className="app-shell">
        <section className="panel" aria-labelledby="patterns-heading">
          <h2 id="patterns-heading">Konsol Penjadwalan &amp; Tarif ({strategyLabel})</h2>
          <div className="toolbar">
            <label htmlFor="m19-tier">Strategi tarif:</label>
            <select
              id="m19-tier"
              value={tier}
              onChange={(e) => setTier(e.target.value as PricingTier)}
            >
              <option value="regular">Tarif Reguler</option>
              <option value="member">Diskon Member 15%</option>
              <option value="happy-hour">Happy Hour -Rp 25.000</option>
            </select>

            <button type="button" disabled={!canUndo} onClick={undo}>
              Undo
            </button>
            <button type="button" disabled={!canRedo} onClick={redo}>
              Redo
            </button>
          </div>

          <ul>
            {bookings.map((b) => (
              <li key={b.id}>
                <strong>{b.id}</strong> — {b.customerName} ({b.maskedPhone}) · Jam{' '}
                <span data-testid={`slot-${b.id}`}>{b.slotTime}</span> ·{' '}
                <span data-testid={`price-${b.id}`}>{formatRupiah(b.finalRupiah)}</span>{' '}
                <button type="button" onClick={() => rescheduleSlot(b.id, '14:00')}>
                  Geser {b.id} ke 14:00
                </button>
              </li>
            ))}
          </ul>
        </section>
      </main>
    </div>
  );
}
