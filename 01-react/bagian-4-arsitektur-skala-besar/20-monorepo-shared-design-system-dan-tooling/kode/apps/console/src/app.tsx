// File: apps/console/src/app.tsx
import { BookingContractSchema, formatRupiah } from '@antrerapi/contracts';
import { StatusBadge } from '@antrerapi/ui';

const SAMPLE = BookingContractSchema.parse({
  id: 'AR-101',
  tenantSlug: 'salon-melati.antrerapi.test',
  customerName: 'Ayu Lestari',
  totalRupiah: 155000,
  status: 'MENUNGGU',
});

export function App() {
  return (
    <main>
      <h1>AntreRapi Console · Modul 20 Monorepo</h1>
      <p>
        <strong>{SAMPLE.id}</strong> — {SAMPLE.customerName} · {formatRupiah(SAMPLE.totalRupiah)} ·{' '}
        <StatusBadge status={SAMPLE.status} />
      </p>
    </main>
  );
}
