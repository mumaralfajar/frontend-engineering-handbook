// File: test/catalog-fetcher.test.ts
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { fetchCatalogCount } from '../src/catalog-fetcher';

const server = setupServer(
  http.get('https://nusamarket.test/api/v1/catalog', () => HttpResponse.json({ count: 12 })),
);

beforeAll(() => server.listen());
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

describe('Latihan 2 — MSW 3 SetupServer', () => {
  it('mengembalikan count pada 200 dan melempar error pada override 500', async () => {
    expect(await fetchCatalogCount()).toBe(12);

    server.use(
      http.get('https://nusamarket.test/api/v1/catalog', () =>
        HttpResponse.json({ error: 'down' }, { status: 500 }),
      ),
    );
    await expect(fetchCatalogCount()).rejects.toThrow(/HTTP_500/);
  });
});
