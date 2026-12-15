// File: test/cdn-pwa.test.tsx
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HttpResponse, http } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { App } from '../src/app.tsx';
import { diagnoseLegacyCacheHeader, getCachePolicyForAsset } from '../src/cdn/cache-headers.ts';
import { attemptChunkErrorRecovery } from '../src/pwa/chunk-recovery.ts';

const receivedKeys: string[] = [];

const server = setupServer(
  http.post('*/api/v1/tenants/:tenantSlug/bookings/:bookingId/check-in', ({ request, params }) => {
    const key = request.headers.get('Idempotency-Key') ?? '';
    receivedKeys.push(key);
    return HttpResponse.json({ ok: true, bookingId: params.bookingId }, { status: 200 });
  }),
);

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => {
  cleanup();
  server.resetHandlers();
  receivedKeys.length = 0;
  sessionStorage.clear();
});
afterAll(() => server.close());

describe('Modul 24 — CDN Caching, ChunkLoadError & PWA Offline-First', () => {
  it('menerapkan aturan emas Cache-Control CDN dan mendiagnosis bug legacy SW', () => {
    expect(getCachePolicyForAsset('/assets/app-1234.js').cacheControl).toContain('immutable');
    expect(getCachePolicyForAsset('/index.html').cacheControl).toContain('no-cache');
    expect(getCachePolicyForAsset('/env.js').cacheControl).toContain('no-store');
    expect(getCachePolicyForAsset('/sw.js').cacheControl).toContain('max-age=0');

    expect(diagnoseLegacyCacheHeader('/index.html', 'public, max-age=31536000, immutable')).toMatch(/ChunkLoadError/);
  });

  it('melakukan reload satu kali saat ChunkLoadError dan mencegah loop reload', () => {
    const reload = vi.fn();
    const err = new Error('Failed to fetch dynamically imported module');

    expect(attemptChunkErrorRecovery({ error: err, storage: sessionStorage, reload })).toBe('reloaded');
    expect(attemptChunkErrorRecovery({ error: err, storage: sessionStorage, reload })).toBe('already-attempted');
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('menyimpan check-in offline dan menyinkronkannya via MSW dengan Idempotency-Key', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: /simpan check-in offline/i }));
    await waitFor(() => {
      expect(screen.getByTestId('queue-count').textContent).toBe('Total Antrean: 1');
    });

    await user.click(screen.getByRole('button', { name: /sinkronkan antrean offline/i }));
    await waitFor(() => {
      expect(screen.getByTestId('sync-summary').textContent).toBe('Tersinkron: 1, Gagal: 0');
    });
    expect(receivedKeys).toEqual(['idem-m24-1']);
  });
});
