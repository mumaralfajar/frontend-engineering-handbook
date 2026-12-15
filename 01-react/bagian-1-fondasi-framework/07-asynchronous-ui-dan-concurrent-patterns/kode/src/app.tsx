// File: src/app.tsx
import { useState } from 'react';
import { ConcurrentSlotSearch } from './components/concurrent-slot-search.tsx';
import { SlotDetailSuspense } from './components/slot-detail-suspense.tsx';
import {
  clearSlotDetailCache,
  getSlotDetailPromise,
  type TenantSlug,
} from './domain/slot-search-api.ts';

export function App() {
  const [tenantSlug, setTenantSlug] = useState<TenantSlug>('salon-melati.antrerapi.test');
  const [selectedSlotId, setSelectedSlotId] = useState('slot-101');
  const [retryNonce, setRetryNonce] = useState(0);

  function handleTenantChange(nextTenant: TenantSlug) {
    setTenantSlug(nextTenant);
    setSelectedSlotId(nextTenant === 'salon-melati.antrerapi.test' ? 'slot-101' : 'slot-201');
  }

  function handleRetryDetail() {
    clearSlotDetailCache(tenantSlug, selectedSlotId);
    setRetryNonce((n) => n + 1);
  }

  const slotPromise = getSlotDetailPromise(tenantSlug, selectedSlotId);

  return (
    <main className="app-shell">
      <header>
        <h1>AntreRapi Console · Modul 07 Asynchronous UI &amp; Concurrent Patterns</h1>
        <p>Tenant aktif: {tenantSlug}</p>
      </header>

      <ConcurrentSlotSearch
        tenantSlug={tenantSlug}
        onTenantChange={handleTenantChange}
        onSelectSlot={setSelectedSlotId}
      />

      <SlotDetailSuspense key={`${tenantSlug}:${selectedSlotId}:${retryNonce}`} slotPromise={slotPromise} onRetry={handleRetryDetail} />
    </main>
  );
}
