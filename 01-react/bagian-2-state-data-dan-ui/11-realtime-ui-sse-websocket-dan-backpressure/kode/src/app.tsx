// File: src/app.tsx
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';
import { LiveQueueBoard } from './components/live-queue-board.tsx';
import type { TenantSlug } from './domain/realtime-queue.ts';

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: false } },
});

export function App() {
  const [tenantSlug, setTenantSlug] = useState<TenantSlug>('salon-melati.antrerapi.test');

  function handleSwitchTenant(nextTenant: TenantSlug) {
    // BR-01: Bersihkan seluruh cache TanStack Query tenant sebelumnya saat berpindah tenant.
    queryClient.removeQueries({ queryKey: ['antrerapi', 'tenant', tenantSlug] });
    setTenantSlug(nextTenant);
  }

  return (
    <QueryClientProvider client={queryClient}>
      <div className="app-shell">
        <header className="toolbar">
          <h1>AntreRapi Console · Modul 11 Real-time SSE &amp; Backpressure</h1>
          <select
            aria-label="Pilih tenant"
            value={tenantSlug}
            onChange={(e) => handleSwitchTenant(e.target.value as TenantSlug)}
          >
            <option value="salon-melati.antrerapi.test">salon-melati.antrerapi.test</option>
            <option value="klinik-sehat.antrerapi.test">klinik-sehat.antrerapi.test</option>
          </select>
        </header>
        <main>
          <LiveQueueBoard tenantSlug={tenantSlug} />
        </main>
      </div>
    </QueryClientProvider>
  );
}
