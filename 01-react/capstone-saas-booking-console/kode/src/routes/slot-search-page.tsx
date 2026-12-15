// File: src/routes/slot-search-page.tsx
import { useDeferredValue, useEffect, useState, useTransition } from 'react';
import { useTenantState } from '../context/tenant-context.tsx';
import {
  formatCustomerPhone,
  formatOutletTime,
  formatRupiah,
  searchBookingsAsync,
  type BookingItem,
  type BookingSearchFetcher,
} from '../domain/antrerapi-data.ts';

interface SlotSearchPageProps {
  fetcher?: BookingSearchFetcher;
}

export function SlotSearchPage({ fetcher = searchBookingsAsync }: SlotSearchPageProps) {
  const { tenantSlug, tenant, role } = useTenantState();
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query);
  const [items, setItems] = useState<readonly BookingItem[]>([]);
  const [isPendingList, startTransition] = useTransition();

  useEffect(() => {
    const controller = new AbortController();

    fetcher({ tenantSlug, query: deferredQuery, signal: controller.signal })
      .then((res) => {
        if (!controller.signal.aborted) {
          startTransition(() => {
            setItems(res);
          });
        }
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === 'AbortError') {
          return;
        }
      });

    return () => {
      controller.abort();
    };
  }, [tenantSlug, deferredQuery, fetcher]);

  return (
    <section className="panel" aria-labelledby="slot-search-heading">
      <h2 id="slot-search-heading">Cari pelanggan &amp; slot ({tenant.name})</h2>

      <div className="toolbar">
        <label htmlFor="cap-search-query">Kata kunci:</label>
        <input
          id="cap-search-query"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Nama pelanggan, staf, atau layanan"
        />
        {isPendingList ? <span role="status">Menyaring...</span> : null}
      </div>

      <ul>
        {items.map((item) => (
          <li key={item.id}>
            <strong>{item.customerName}</strong> ({formatCustomerPhone(item.customerPhone, role)}) —{' '}
            {item.serviceName} · {formatOutletTime(item.startIsoUtc, tenant.timeZone)} ·{' '}
            {formatRupiah(item.totalRupiah)}
          </li>
        ))}
      </ul>
    </section>
  );
}
