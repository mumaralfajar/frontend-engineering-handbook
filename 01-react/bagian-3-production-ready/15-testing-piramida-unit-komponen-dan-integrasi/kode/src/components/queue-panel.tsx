// File: src/components/queue-panel.tsx
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { checkinQueueItem, fetchQueue } from '../api/queue-api.ts';
import { formatRupiah } from '../domain/pricing.ts';
import { useBookingFilter } from '../hooks/use-booking-filter.ts';

export function QueuePanel() {
  const queryClient = useQueryClient();
  const [mutationError, setMutationError] = useState<string | null>(null);

  const queueQuery = useQuery({
    queryKey: ['antrerapi', 'm15', 'queue'],
    queryFn: ({ signal }) => fetchQueue(signal),
  });

  const {
    statusFilter,
    setStatusFilter,
    searchQuery,
    setSearchQuery,
    filteredItems,
    resetFilters,
  } = useBookingFilter(queueQuery.data ?? []);

  const checkinMutation = useMutation({
    mutationFn: (id: string) => checkinQueueItem(id),
    onMutate: () => {
      setMutationError(null);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['antrerapi', 'm15', 'queue'] });
    },
    onError: (err) => {
      setMutationError(err instanceof Error ? err.message : 'Check-in gagal.');
    },
  });

  return (
    <section className="panel" aria-labelledby="queue-heading">
      <h2 id="queue-heading">Daftar antrean pelanggan</h2>

      <div className="toolbar">
        <label htmlFor="m15-search">Cari pelanggan:</label>
        <input
          id="m15-search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Nama atau kode"
        />

        <label htmlFor="m15-status">Status:</label>
        <select
          id="m15-status"
          value={statusFilter}
          onChange={(e) =>
            setStatusFilter(e.target.value as 'SEMUA' | 'MENUNGGU' | 'CHECKIN')
          }
        >
          <option value="SEMUA">SEMUA</option>
          <option value="MENUNGGU">MENUNGGU</option>
          <option value="CHECKIN">CHECKIN</option>
        </select>

        <button type="button" onClick={resetFilters}>
          Reset filter
        </button>
      </div>

      {queueQuery.isError ? (
        <div role="alert" className="error-banner">
          <p>{queueQuery.error instanceof Error ? queueQuery.error.message : 'Gagal memuat.'}</p>
          <button type="button" onClick={() => void queueQuery.refetch()}>
            Coba lagi
          </button>
        </div>
      ) : null}

      {mutationError ? (
        <p role="alert" className="error-banner">
          {mutationError}
        </p>
      ) : null}

      {queueQuery.isPending ? <p role="status">Memuat data antrean...</p> : null}

      <ul>
        {filteredItems.map((item) => (
          <li key={item.id}>
            <strong>{item.id}</strong> — {item.customerName} ({item.serviceName}) ·{' '}
            {formatRupiah(item.totalRupiah)} ·{' '}
            <span data-testid={`m15-status-${item.id}`}>{item.status}</span>{' '}
            <button
              type="button"
              disabled={item.status !== 'MENUNGGU' || checkinMutation.isPending}
              onClick={() => checkinMutation.mutate(item.id)}
            >
              Check-in {item.id}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
