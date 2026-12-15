// File: src/routes/bookings-board-page.tsx
import { useQuery } from '@tanstack/react-query';
import { Suspense, use, useState } from 'react';
import { useSearchParams } from 'react-router';
import { fetchTenantBookings } from '../api/capstone-api.ts';
import { capstoneKeys } from '../api/capstone-query-keys.ts';
import { ErrorBoundary } from '../components/error-boundary.tsx';
import { useTenantState } from '../context/tenant-context.tsx';
import {
  clearBookingDetailCache,
  formatCustomerPhone,
  formatOutletTime,
  formatRupiah,
  getBookingDetailPromise,
  INITIAL_BOOKINGS,
  type BookingItem,
} from '../domain/antrerapi-data.ts';

function BookingDetailPanel({ promise }: { promise: Promise<BookingItem> }) {
  const { tenant, role } = useTenantState();
  const detail = use(promise);

  return (
    <aside className="panel" aria-label="Detail booking terpilih">
      <h3>
        Detail {detail.id} — {detail.serviceName}
      </h3>
      <p>
        Pelanggan: <strong>{detail.customerName}</strong> (
        {formatCustomerPhone(detail.customerPhone, role)})
      </p>
      <p>
        Staf: {detail.staffName} · Jam {formatOutletTime(detail.startIsoUtc, tenant.timeZone)} (
        {tenant.timeZone}) · Total {formatRupiah(detail.totalRupiah)} (DP{' '}
        {formatRupiah(detail.dpRupiah)})
      </p>
    </aside>
  );
}

export function BookingsBoardPage() {
  const { tenantSlug, tenant, role } = useTenantState();
  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const statusFilter = searchParams.get('status') ?? 'SEMUA';
  const rawStaffFilter = searchParams.get('staff') ?? 'SEMUA';
  const staffFilter =
    rawStaffFilter === 'SEMUA' || tenant.staffList.includes(rawStaffFilter)
      ? rawStaffFilter
      : 'SEMUA';

  const bookingsQuery = useQuery({
    queryKey: capstoneKeys.bookings(tenantSlug),
    queryFn: ({ signal }) => fetchTenantBookings(tenantSlug, signal),
    initialData: () => INITIAL_BOOKINGS.filter((item) => item.tenantSlug === tenantSlug),
    staleTime: Infinity,
  });

  const tenantBookings = bookingsQuery.data;
  const filteredBookings = tenantBookings.filter((item) => {
    if (statusFilter !== 'SEMUA' && item.status !== statusFilter) {
      return false;
    }
    if (staffFilter !== 'SEMUA' && item.staffName !== staffFilter) {
      return false;
    }
    return true;
  });

  function updateFilter(key: 'status' | 'staff', value: string) {
    const next = new URLSearchParams(searchParams);
    if (value === 'SEMUA') {
      next.delete(key);
    } else {
      next.set(key, value);
    }
    setSearchParams(next);
  }

  const activeBookingId =
    selectedId && tenantBookings.some((item) => item.id === selectedId)
      ? selectedId
      : (filteredBookings[0]?.id ?? null);

  return (
    <div className="field-grid">
      <section className="panel" aria-labelledby="board-heading">
        <h2 id="board-heading">Papan antrean {tenant.name}</h2>

        <div className="toolbar">
          <label htmlFor="filter-status">Status:</label>
          <select
            id="filter-status"
            value={statusFilter}
            onChange={(e) => updateFilter('status', e.target.value)}
          >
            <option value="SEMUA">Semua status</option>
            <option value="MENUNGGU">MENUNGGU</option>
            <option value="CHECKIN">CHECKIN</option>
            <option value="SELESAI">SELESAI</option>
          </select>

          <label htmlFor="filter-staff">Staf:</label>
          <select
            id="filter-staff"
            value={staffFilter}
            onChange={(e) => updateFilter('staff', e.target.value)}
          >
            <option value="SEMUA">Semua staf</option>
            {tenant.staffList.map((staff) => (
              <option key={staff} value={staff}>
                {staff}
              </option>
            ))}
          </select>
        </div>

        <table className="booking-table">
          <thead>
            <tr>
              <th>Kode</th>
              <th>Pelanggan</th>
              <th>Telepon ({role})</th>
              <th>Staf</th>
              <th>Jam ({tenant.timeZone})</th>
              <th>Total</th>
              <th>Status</th>
              <th>Aksi</th>
            </tr>
          </thead>
          <tbody>
            {filteredBookings.map((item) => (
              <tr key={item.id}>
                <td>{item.id}</td>
                <td>{item.customerName}</td>
                <td>{formatCustomerPhone(item.customerPhone, role)}</td>
                <td>{item.staffName}</td>
                <td>{formatOutletTime(item.startIsoUtc, tenant.timeZone)}</td>
                <td>{formatRupiah(item.totalRupiah)}</td>
                <td>{item.status}</td>
                <td>
                  <button
                    type="button"
                    className="secondary"
                    onClick={() => setSelectedId(item.id)}
                  >
                    Detail
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {activeBookingId ? (
        <ErrorBoundary onRetry={clearBookingDetailCache}>
          <Suspense
            key={`${tenantSlug}:${activeBookingId}`}
            fallback={<p role="status">Memuat detail booking...</p>}
          >
            <BookingDetailPanel
              promise={getBookingDetailPromise(tenantSlug, activeBookingId)}
            />
          </Suspense>
        </ErrorBoundary>
      ) : null}
    </div>
  );
}
