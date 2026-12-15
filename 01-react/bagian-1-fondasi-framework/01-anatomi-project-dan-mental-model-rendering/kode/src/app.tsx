// File: src/app.tsx
import { ServiceCard } from './components/service-card.tsx';
import {
  calculateOutletCapacity,
  formatRupiah,
  formatSlotTime,
  type IndonesiaTimeZone,
  type OutletService,
} from './domain/booking.ts';

export interface AppProps {
  readonly tenantDomain?: string | undefined;
  readonly timeZone?: IndonesiaTimeZone | undefined;
  readonly openedAtUtc?: string | undefined;
  readonly services?: readonly OutletService[] | undefined;
}

export const DEFAULT_SERVICES: readonly OutletService[] = [
  {
    serviceId: 'SVC-01',
    name: 'Potong Rambut & Cuci',
    durationMinutes: 45,
    priceIdr: 85_000,
    activeStaffCount: 3,
  },
  {
    serviceId: 'SVC-02',
    name: 'Perawatan Wajah Dasar',
    durationMinutes: 60,
    priceIdr: 175_000,
    activeStaffCount: 2,
  },
];

export function App({
  tenantDomain = 'salon-melati.antrerapi.test',
  timeZone = 'Asia/Jakarta',
  openedAtUtc = '2026-06-10T02:00:00Z',
  services = DEFAULT_SERVICES,
}: AppProps) {
  const summary = calculateOutletCapacity(services);

  return (
    <main className="console-shell">
      <header>
        <h1>AntreRapi Console · {tenantDomain}</h1>
        <p>Jadwal pembukaan: {formatSlotTime(openedAtUtc, timeZone)}</p>
        <p data-testid="capacity-summary">
          {summary.totalServices} layanan · {summary.totalActiveStaff} staf · Paket dasar{' '}
          {formatRupiah(summary.totalRevenuePotentialIdr)}
        </p>
      </header>
      <ul className="service-grid">
        {services.map((service) => (
          <ServiceCard key={service.serviceId} service={service} />
        ))}
      </ul>
    </main>
  );
}
