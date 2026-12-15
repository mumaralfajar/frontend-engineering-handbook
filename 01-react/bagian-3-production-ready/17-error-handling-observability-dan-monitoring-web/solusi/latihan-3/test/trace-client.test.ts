// File: test/trace-client.test.ts
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createTraceparentHeader, fetchWithTraceparent } from '../src/trace-client.ts';

let seenHeader: string | null = null;
const server = setupServer(
  http.get('https://api.antrerapi.test/v1/bookings', ({ request }) => {
    seenHeader = request.headers.get('traceparent');
    return HttpResponse.json({ items: [] });
  }),
);

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => {
  server.resetHandlers();
  seenHeader = null;
});
afterAll(() => server.close());

describe('Latihan 3 · W3C traceparent', () => {
  it('menyuntikkan header traceparent berformat valid pada request API', async () => {
    const header = createTraceparentHeader();
    expect(header).toMatch(/^00-[0-9a-f]{32}-[0-9a-f]{16}-01$/);

    const out = await fetchWithTraceparent('https://api.antrerapi.test/v1/bookings', header);
    expect(out.status).toBe(200);
    expect(seenHeader).toBe(header);
  });
});
