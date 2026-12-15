// File: src/components/concurrent-slot-search.tsx
import { useDeferredValue, useEffect, useState, useTransition } from 'react';
import {
  defaultSearchSlots,
  formatRupiah,
  formatSlotTime,
  maskPhoneNumber,
  type SlotRecord,
  type SlotSearchFetcher,
  type TenantSlug,
} from '../domain/slot-search-api.ts';

interface ConcurrentSlotSearchProps {
  tenantSlug: TenantSlug;
  onTenantChange: (nextTenant: TenantSlug) => void;
  onSelectSlot: (slotId: string) => void;
  searchFetcher?: SlotSearchFetcher;
}

export function ConcurrentSlotSearch({
  tenantSlug,
  onTenantChange,
  onSelectSlot,
  searchFetcher = defaultSearchSlots,
}: ConcurrentSlotSearchProps) {
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query);
  const [results, setResults] = useState<readonly SlotRecord[]>([]);
  const [isFetching, setIsFetching] = useState(false);
  const [isPendingTenant, startTransition] = useTransition();

  useEffect(() => {
    const controller = new AbortController();
    setIsFetching(true);

    searchFetcher({
      tenantSlug,
      query: deferredQuery,
      signal: controller.signal,
    })
      .then((items) => {
        if (!controller.signal.aborted) {
          setResults(items);
          setIsFetching(false);
        }
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === 'AbortError') {
          return;
        }
        setIsFetching(false);
      });

    return () => {
      controller.abort();
    };
  }, [tenantSlug, deferredQuery, searchFetcher]);

  const isStaleQuery = query !== deferredQuery;

  return (
    <section className="panel" aria-labelledby="concurrent-search-heading">
      <h2 id="concurrent-search-heading">Pencarian slot bebas race condition</h2>

      <div className="toolbar" role="group" aria-label="Pilih tenant aktif">
        <button
          type="button"
          onClick={() => startTransition(() => onTenantChange('salon-melati.antrerapi.test'))}
          aria-pressed={tenantSlug === 'salon-melati.antrerapi.test'}
        >
          Salon Melati (WIB)
        </button>
        <button
          type="button"
          onClick={() => startTransition(() => onTenantChange('klinik-sehat.antrerapi.test'))}
          aria-pressed={tenantSlug === 'klinik-sehat.antrerapi.test'}
        >
          Klinik Sehat (WITA)
        </button>
        {isPendingTenant ? <span role="status">Berpindah tenant...</span> : null}
      </div>

      <div className="toolbar">
        <label htmlFor="slot-search-input">Cari pelanggan / layanan:</label>
        <input
          id="slot-search-input"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Contoh: Ayu atau Creambath"
        />
        {isFetching ? <span role="status">Memuat slot...</span> : null}
      </div>

      <ul className={`slot-list ${isStaleQuery ? 'stale-hint' : ''}`}>
        {results.map((slot) => (
          <li key={slot.id} className="slot-item">
            <div>
              <strong>{slot.customerName}</strong> ({maskPhoneNumber(slot.customerPhone)}) —{' '}
              {slot.serviceName} · {formatSlotTime(slot.startIsoUtc, slot.timeZone)} ·{' '}
              {formatRupiah(slot.priceRupiah)}
            </div>
            <button type="button" onClick={() => onSelectSlot(slot.id)}>
              Lihat detail
            </button>
          </li>
        ))}
        {!isFetching && results.length === 0 ? <li>Tidak ada slot yang cocok.</li> : null}
      </ul>
    </section>
  );
}
