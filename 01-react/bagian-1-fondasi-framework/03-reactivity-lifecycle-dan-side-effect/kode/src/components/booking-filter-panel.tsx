// File: src/components/booking-filter-panel.tsx
import { useState } from 'react';

export interface ServiceOption {
  readonly id: string;
  readonly name: string;
  readonly priceIdr: number;
}

export interface BookingFilterPanelProps {
  readonly services: readonly ServiceOption[];
}

export function BookingFilterPanel({ services }: BookingFilterPanelProps) {
  const [query, setQuery] = useState('');
  const [extraSlots, setExtraSlots] = useState(0);

  // Derived state murni: dihitung langsung saat render tanpa useEffect redundant
  const normalized = query.trim().toLowerCase();
  const filtered = services.filter((svc) =>
    normalized.length === 0 || svc.name.toLowerCase().includes(normalized),
  );
  const totalTariffIdr = filtered.reduce((sum, svc) => sum + svc.priceIdr, 0);

  const formattedTotal = new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(totalTariffIdr);

  const handleAddThreeSlots = () => {
    // Functional updater menjamin ketiga update berurutan tidak menimpa snapshot lama
    setExtraSlots((prev) => prev + 1);
    setExtraSlots((prev) => prev + 1);
    setExtraSlots((prev) => prev + 1);
  };

  return (
    <section className="card" aria-label="Filter Layanan & Slot Tambahan">
      <div>
        <label htmlFor="filter-service">Saring layanan</label>
        <input
          id="filter-service"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.currentTarget.value)}
        />
      </div>
      <p data-testid="derived-summary">
        {filtered.length} layanan cocok · Total tarif dasar: {formattedTotal}
      </p>
      <div>
        <span data-testid="extra-slots">Slot tambahan: {extraSlots}</span>{' '}
        <button type="button" onClick={handleAddThreeSlots}>
          Tambah 3 Slot Darurat
        </button>
      </div>
    </section>
  );
}
