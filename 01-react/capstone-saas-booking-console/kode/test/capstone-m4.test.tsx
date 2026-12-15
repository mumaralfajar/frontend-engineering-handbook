// File: test/capstone-m4.test.tsx
import { HttpResponse, http } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { parseCapstoneRuntimeEnv } from '../src/config/capstone-runtime-env.ts';
import { CapstoneOfflineCheckinQueue } from '../src/pwa/capstone-offline-queue.ts';

const receivedKeys: string[] = [];

const server = setupServer(
  http.post('https://api.antrerapi.test/v1/bookings/:bookingId/checkin', ({ request, params }) => {
    receivedKeys.push(request.headers.get('Idempotency-Key') ?? '');
    return HttpResponse.json({ ok: true, bookingId: params.bookingId }, { status: 200 });
  }),
);

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => {
  server.resetHandlers();
  receivedKeys.length = 0;
});
afterAll(() => server.close());

describe('Capstone AntreRapi M4 — Runtime Config & Offline Check-In Queue', () => {
  it('memvalidasi window.__ENV__ dan menolak URL HTTP non-localhost', () => {
    const valid = parseCapstoneRuntimeEnv({
      appEnv: 'production',
      apiBaseUrl: 'https://api.antrerapi.test/',
      tenantMode: 'subdomain',
      releaseVersion: '2026.12.0',
    });
    expect(valid.ok).toBe(true);
    if (valid.ok) {
      expect(valid.env.apiBaseUrl).toBe('https://api.antrerapi.test');
      expect(Object.isFrozen(valid.env)).toBe(true);
    }

    const invalid = parseCapstoneRuntimeEnv({
      appEnv: 'production',
      apiBaseUrl: 'http://api.antrerapi.test',
      tenantMode: 'path',
    });
    expect(invalid.ok).toBe(false);
  });

  it('menyimpan check-in offline dan melakukan flush idempoten melalui postCheckinBooking', async () => {
    const queue = new CapstoneOfflineCheckinQueue();
    await queue.enqueue({
      id: 'cap-offline-1',
      tenantSlug: 'klinik-sehat.antrerapi.test',
      bookingId: 'BKG-M4-001',
      idempotencyKey: 'idem-capstone-m4-1',
      queuedAt: '2026-12-16T04:00:00.000Z',
    });

    const beforeFlush = await queue.listAll();
    expect(beforeFlush.length).toBe(1);
    expect(beforeFlush[0]?.status).toBe('pending');

    const result = await queue.flushPending();
    expect(result).toEqual({ syncedCount: 1, failedCount: 0 });
    expect(receivedKeys).toEqual(['idem-capstone-m4-1']);

    const afterFlush = await queue.listAll();
    expect(afterFlush[0]?.status).toBe('synced');
  });
});
