// File: src/app.tsx
import { BookingTabs } from './components/booking-tabs.tsx';
import { TenantProvider, useTenantDispatch, useTenantState } from './context/tenant-context.tsx';
import { useBookingFilter, type BookingRecord } from './hooks/use-booking-filter.ts';

const SAMPLE_RECORDS: readonly BookingRecord[] = [
  { bookingId: 'BK-01', customerName: 'Siti Rahma', tenantSlug: 'salon-melati', status: 'waiting' },
  { bookingId: 'BK-02', customerName: 'Budi Santoso', tenantSlug: 'salon-melati', status: 'checked-in' },
  { bookingId: 'BK-03', customerName: 'Dewi Lestari', tenantSlug: 'klinik-sehat', status: 'waiting' },
];

export function WalkinCounterButton() {
  const dispatch = useTenantDispatch();
  return (
    <button type="button" onClick={() => dispatch({ type: 'INCREMENT_WALKIN' })}>
      Tambah Walk-in
    </button>
  );
}

function QueueTabContent({
  tenantRecords,
}: {
  readonly tenantRecords: readonly BookingRecord[];
}) {
  const { searchText, setSearchText, statusFilter, setStatusFilter, filtered, resetFilters } =
    useBookingFilter(tenantRecords);

  return (
    <BookingTabs defaultTab="queue">
      <BookingTabs.List label="Navigasi Panel Konsol">
        <BookingTabs.Trigger value="queue">Daftar Antrean</BookingTabs.Trigger>
        <BookingTabs.Trigger value="ringkasan">Ringkasan Cabang</BookingTabs.Trigger>
      </BookingTabs.List>
      <BookingTabs.Panel value="queue">
        <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.75rem' }}>
          <input
            type="search"
            aria-label="Cari pelanggan"
            value={searchText}
            onChange={(e) => setSearchText(e.currentTarget.value)}
          />
          <select
            aria-label="Status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.currentTarget.value as 'all' | 'waiting' | 'checked-in')}
          >
            <option value="all">Semua</option>
            <option value="waiting">Menunggu</option>
            <option value="checked-in">Hadir</option>
          </select>
          <button type="button" onClick={resetFilters}>
            Reset Filter
          </button>
        </div>
        <ul>
          {filtered.map((item) => (
            <li key={item.bookingId}>
              {item.customerName} ({item.status})
            </li>
          ))}
        </ul>
      </BookingTabs.Panel>
      <BookingTabs.Panel value="ringkasan">
        <p data-testid="summary-panel">Total booking cabang aktif: {tenantRecords.length}</p>
      </BookingTabs.Panel>
    </BookingTabs>
  );
}

function ConsoleWorkspace() {
  const tenant = useTenantState();
  const dispatch = useTenantDispatch();
  const tenantRecords = SAMPLE_RECORDS.filter((rec) => rec.tenantSlug === tenant.tenantSlug);

  return (
    <main className="console-box">
      <header>
        <h1>{tenant.outletLabel}</h1>
        <p data-testid="tenant-domain">Domain: {tenant.tenantSlug}.antrerapi.test</p>
        <p data-testid="walkin-count">Walk-in hari ini: {tenant.quickIncrementCount}</p>
        <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem' }}>
          <WalkinCounterButton />
          <button
            type="button"
            onClick={() =>
              dispatch({
                type: 'SWITCH_TENANT',
                tenantSlug: tenant.tenantSlug === 'salon-melati' ? 'klinik-sehat' : 'salon-melati',
                outletLabel:
                  tenant.tenantSlug === 'salon-melati'
                    ? 'Klinik Sehat (Makassar)'
                    : 'Salon Melati (Jakarta)',
              })
            }
          >
            Ganti Cabang
          </button>
        </div>
      </header>

      {/* key={tenant.tenantSlug} otomatis me-reset filter saat cabang berpindah (BR-01) */}
      <QueueTabContent key={tenant.tenantSlug} tenantRecords={tenantRecords} />
    </main>
  );
}

export function App() {
  return (
    <TenantProvider>
      <ConsoleWorkspace />
    </TenantProvider>
  );
}
