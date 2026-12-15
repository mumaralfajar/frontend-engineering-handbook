// File: src/app.tsx
import { useEffect, useMemo, useState } from 'react';
import { getCachePolicyForAsset } from './cdn/cache-headers.ts';
import { OfflineCheckinQueue, type QueuedCheckinItem } from './pwa/offline-checkin-queue.ts';
import { ANTRERAPI_WORKBOX_ROUTES } from './pwa/workbox-config.ts';

const INSPECTED_PATHS = ['/index.html', '/env.js', '/sw.js', '/assets/app-a1b2c3d4.js'] as const;

export function App() {
  const queue = useMemo(() => new OfflineCheckinQueue(), []);
  const [items, setItems] = useState<readonly QueuedCheckinItem[]>([]);
  const [syncSummary, setSyncSummary] = useState<string>('Belum ada sinkronisasi');

  useEffect(() => {
    void queue.listAll().then(setItems);
  }, [queue]);

  async function handleEnqueueOffline() {
    const seq = items.length + 1;
    await queue.enqueue({
      id: `q-${seq}`,
      tenantSlug: 'klinik-sehat',
      bookingId: `BKG-10${seq}`,
      idempotencyKey: `idem-m24-${seq}`,
      queuedAt: '2026-12-16T04:00:00.000Z',
    });
    setItems(await queue.listAll());
  }

  async function handleFlushQueue() {
    const result = await queue.flushPending();
    setItems(await queue.listAll());
    setSyncSummary(`Tersinkron: ${result.syncedCount}, Gagal: ${result.failedCount}`);
  }

  return (
    <main className="shell">
      <section className="panel">
        <span className="badge">AntreRapi · CDN Caching &amp; PWA Offline-First</span>
        <h1>Hosting, CDN Caching &amp; PWA Offline-First</h1>

        <div className="row">
          <button type="button" onClick={() => void handleEnqueueOffline()}>
            Simpan Check-In Offline
          </button>
          <button type="button" className="secondary" onClick={() => void handleFlushQueue()}>
            Sinkronkan Antrean Offline
          </button>
        </div>
        <p data-testid="sync-summary">{syncSummary}</p>
        <p data-testid="queue-count">Total Antrean: {items.length}</p>
      </section>

      <section className="panel">
        <h2>Aturan Emas Cache-Control CDN</h2>
        <div className="grid">
          {INSPECTED_PATHS.map((p) => {
            const policy = getCachePolicyForAsset(p);
            return (
              <article className="card" key={p}>
                <strong>{policy.pathPattern}</strong>
                <p>
                  <code>{policy.cacheControl}</code>
                </p>
              </article>
            );
          })}
        </div>
      </section>

      <section className="panel">
        <h2>Workbox Routing Strategy ({ANTRERAPI_WORKBOX_ROUTES.length} aturan)</h2>
        <ul>
          {ANTRERAPI_WORKBOX_ROUTES.map((r) => (
            <li key={r.id}>
              <strong>{r.strategy}</strong> — {r.matchDescription}
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
