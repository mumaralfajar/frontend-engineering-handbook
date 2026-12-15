// File: src/components/slot-detail-suspense.tsx
import { Suspense, use } from 'react';
import {
  formatRupiah,
  formatSlotTime,
  maskPhoneNumber,
  type SlotRecord,
} from '../domain/slot-search-api.ts';
import { AsyncErrorBoundary } from './async-error-boundary.tsx';

function SlotDetailContent({ slotPromise }: { slotPromise: Promise<SlotRecord> }) {
  const slot = use(slotPromise);

  return (
    <article aria-label={`Detail slot ${slot.id}`}>
      <h3>{slot.serviceName}</h3>
      <p>
        Pelanggan: <strong>{slot.customerName}</strong> ({maskPhoneNumber(slot.customerPhone)})
      </p>
      <p>
        Staf: {slot.stylistName} · Pukul {formatSlotTime(slot.startIsoUtc, slot.timeZone)} (
        {slot.timeZone}) · Tarif {formatRupiah(slot.priceRupiah)}
      </p>
    </article>
  );
}

export function SlotDetailSuspense({
  slotPromise,
  onRetry,
}: {
  slotPromise: Promise<SlotRecord>;
  onRetry?: () => void;
}) {
  return (
    <section className="panel" aria-labelledby="slot-detail-heading">
      <h2 id="slot-detail-heading">Detail Slot via React 19 use() &amp; Suspense</h2>
      <AsyncErrorBoundary onRetry={onRetry}>
        <Suspense fallback={<p role="status">Memuat detail slot...</p>}>
          <SlotDetailContent slotPromise={slotPromise} />
        </Suspense>
      </AsyncErrorBoundary>
    </section>
  );
}
