// File: src/components/bookings-query-board.tsx
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import {
  formatRupiah,
  type ApiProblemError,
  type PaginatedBookingsPage,
} from '../acl/booking-acl.ts';
import {
  BookingApiError,
  fetchBookingsPage,
  postBookingCheckin,
} from '../api/booking-api.ts';
import { bookingKeys, type TenantSlug } from '../api/booking-query-keys.ts';

export function BookingsQueryBoard() {
  const queryClient = useQueryClient();
  const [tenantSlug, setTenantSlug] = useState<TenantSlug>('salon-melati.antrerapi.test');
  const [page, setPage] = useState(1);
  const [problemBanner, setProblemBanner] = useState<ApiProblemError | null>(null);

  const listQueryKey = bookingKeys.list(tenantSlug, page);

  const bookingsQuery = useQuery({
    queryKey: listQueryKey,
    queryFn: ({ signal }) => fetchBookingsPage({ tenantSlug, page, signal }),
    staleTime: 30_000,
    gcTime: 300_000,
  });

  const checkinMutation = useMutation({
    mutationFn: ({ bookingId, idempotencyKey }: { bookingId: string; idempotencyKey: string }) =>
      postBookingCheckin({
        tenantSlug,
        bookingId,
        idempotencyKey,
      }),
    onMutate: async ({ bookingId }) => {
      setProblemBanner(null);
      const targetTenant = tenantSlug;
      const targetQueryKey = listQueryKey;
      await queryClient.cancelQueries({ queryKey: targetQueryKey });
      const previousPage = queryClient.getQueryData<PaginatedBookingsPage>(targetQueryKey);

      if (previousPage) {
        queryClient.setQueryData<PaginatedBookingsPage>(targetQueryKey, {
          ...previousPage,
          items: previousPage.items.map((item) =>
            item.id === bookingId ? { ...item, status: 'CHECKIN' } : item,
          ),
        });
      }

      return { previousPage, targetQueryKey, targetTenant };
    },
    onError: (error, _vars, context) => {
      if (context?.previousPage && context.targetTenant === tenantSlug) {
        queryClient.setQueryData(context.targetQueryKey, context.previousPage);
      }
      if (error instanceof BookingApiError) {
        setProblemBanner(error.problem);
      }
    },
    onSettled: (_data, _error, _vars, context) => {
      if (context?.targetTenant === tenantSlug) {
        void queryClient.invalidateQueries({ queryKey: bookingKeys.lists(tenantSlug) });
      }
    },
  });

  function handleSwitchTenant(nextTenant: TenantSlug) {
    // BR-01: Kosongkan seluruh cache TanStack Query milik tenant sebelumnya.
    queryClient.removeQueries({ queryKey: bookingKeys.tenant(tenantSlug) });
    setProblemBanner(null);
    setPage(1);
    setTenantSlug(nextTenant);
  }

  return (
    <section className="panel" aria-labelledby="m09-board-heading">
      <h2 id="m09-board-heading">Antrean server state ({tenantSlug})</h2>

      <div className="toolbar">
        <label htmlFor="m09-tenant">Tenant aktif:</label>
        <select
          id="m09-tenant"
          value={tenantSlug}
          onChange={(e) => handleSwitchTenant(e.target.value as TenantSlug)}
        >
          <option value="salon-melati.antrerapi.test">salon-melati.antrerapi.test</option>
          <option value="klinik-sehat.antrerapi.test">klinik-sehat.antrerapi.test</option>
        </select>

        <button
          type="button"
          className="secondary"
          disabled={page <= 1}
          onClick={() => setPage((p) => Math.max(1, p - 1))}
        >
          Halaman sebelumnya
        </button>
        <span>
          Halaman {page} dari {bookingsQuery.data?.totalPages ?? 1}
        </span>
        <button
          type="button"
          className="secondary"
          disabled={page >= (bookingsQuery.data?.totalPages ?? 1)}
          onClick={() => setPage((p) => p + 1)}
        >
          Halaman berikutnya
        </button>
      </div>

      {problemBanner ? (
        <div className="error-banner" role="alert">
          <strong>
            {problemBanner.status} {problemBanner.title}
          </strong>
          <p>{problemBanner.detail}</p>
        </div>
      ) : null}

      {bookingsQuery.isError ? (
        <div className="error-banner" role="alert">
          <strong>Gagal memuat antrean</strong>
          <p>
            {bookingsQuery.error instanceof BookingApiError
              ? `${bookingsQuery.error.problem.status} ${bookingsQuery.error.problem.title}: ${bookingsQuery.error.problem.detail}`
              : 'Terjadi gangguan saat mengambil data antrean.'}
          </p>
        </div>
      ) : null}

      {bookingsQuery.isPending ? <p role="status">Memuat antrean...</p> : null}

      <ul>
        {bookingsQuery.data?.items.map((item) => {
          const outletTime = new Intl.DateTimeFormat('id-ID', {
            hour: '2-digit',
            minute: '2-digit',
            timeZone: tenantSlug.startsWith('klinik') ? 'Asia/Makassar' : 'Asia/Jakarta',
            hour12: false,
          }).format(new Date(item.startIsoUtc));

          return (
            <li key={item.id}>
              <strong>{item.id}</strong> — {item.customerName} ({item.maskedPhone}) ·{' '}
              {item.serviceName} · {outletTime} · {formatRupiah(item.totalRupiah)} · Status:{' '}
              <strong data-testid={`status-${item.id}`}>{item.status}</strong>{' '}
              {item.status === 'MENUNGGU' ? (
                <button
                  type="button"
                  disabled={checkinMutation.isPending}
                  onClick={() =>
                    checkinMutation.mutate({
                      bookingId: item.id,
                      idempotencyKey: crypto.randomUUID(),
                    })
                  }
                >
                  Check-in {item.id}
                </button>
              ) : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
