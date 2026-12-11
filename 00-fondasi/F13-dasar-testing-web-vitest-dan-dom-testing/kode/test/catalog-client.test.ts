// File: test/catalog-client.test.ts
import { afterEach, describe, expect, it, vi } from 'vitest';
import { HttpStatusError, fetchCatalog } from '../src/catalog-client.ts';

describe('fetchCatalog (HTTP fetch boundary mocking)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('mengirim URL query ter-encode dan mem-parse array produk valid dari stub global fetch', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () =>
      new Response(JSON.stringify([{ id: 'P1', name: 'Kopi Aceh', priceIdr: 80_000 }]), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const items = await fetchCatalog(' kopi aceh ');
    expect(items).toEqual([{ id: 'P1', name: 'Kopi Aceh', priceIdr: 80_000 }]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      'https://api.nusamarket.test/products?q=kopi%20aceh',
    );
  });

  it('melempar HttpStatusError pada respons 503 dan menolak payload JSON korup atau float IDR', async () => {
    const fetch503: typeof fetch = async () => new Response('Unavailable', { status: 503 });
    await expect(fetchCatalog('kopi', { fetchImpl: fetch503 })).rejects.toThrow(HttpStatusError);

    const fetchMalformed: typeof fetch = async () =>
      new Response(JSON.stringify([{ wrong: true }]), { status: 200 });
    await expect(fetchCatalog('kopi', { fetchImpl: fetchMalformed })).rejects.toThrow(TypeError);

    const fetchFloatIdr: typeof fetch = async () =>
      new Response(JSON.stringify([{ id: 'P2', name: 'Gula', priceIdr: 99.5 }]), { status: 200 });
    await expect(fetchCatalog('gula', { fetchImpl: fetchFloatIdr })).rejects.toThrow(TypeError);
  });

  it('meneruskan AbortSignal ke fetchImpl dan menghentikan request yang sudah dibatalkan', async () => {
    const controller = new AbortController();
    let receivedSignal: AbortSignal | undefined;

    const fetchSpy = vi.fn<typeof fetch>(async (_input, init) => {
      receivedSignal = init?.signal ?? undefined;
      if (init?.signal?.aborted) {
        throw new DOMException('Aborted', 'AbortError');
      }
      return new Response(JSON.stringify([]), { status: 200 });
    });

    controller.abort(new DOMException('Batal oleh user', 'AbortError'));
    await expect(
      fetchCatalog('teh', { signal: controller.signal, fetchImpl: fetchSpy }),
    ).rejects.toThrow();
    expect(receivedSignal).toBe(controller.signal);
    expect(receivedSignal?.aborted).toBe(true);
  });
});
