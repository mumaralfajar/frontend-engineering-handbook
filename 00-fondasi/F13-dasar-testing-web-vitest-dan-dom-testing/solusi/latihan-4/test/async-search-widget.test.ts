// File: test/async-search-widget.test.ts
import { fireEvent, getByLabelText, getByRole, waitFor } from '@testing-library/dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mountAsyncSearchWidget } from '../src/async-search-widget.ts';

describe('mountAsyncSearchWidget', () => {
  let root: HTMLDivElement;

  afterEach(() => {
    root?.remove();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('menampilkan error HTTP 503 lalu pulih ketika pengguna menekan tombol Coba Lagi', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response('Down', { status: 503 }))
      .mockResolvedValueOnce(new Response(JSON.stringify(['Kopi Toraja']), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    root = document.createElement('div');
    document.body.append(root);
    const widget = mountAsyncSearchWidget(root);

    fireEvent.input(getByLabelText(root, 'Kata Kunci'), { target: { value: 'toraja' } });
    fireEvent.click(getByRole(root, 'button', { name: 'Cari' }));

    await waitFor(() => {
      expect(getByRole(root, 'alert').textContent).toContain('HTTP 503');
    });

    fireEvent.click(getByRole(root, 'button', { name: 'Coba Lagi' }));
    await waitFor(() => {
      expect(getByRole(root, 'status').textContent).toContain('Ditemukan 1 hasil untuk "toraja".');
      expect(root.textContent).toContain('Kopi Toraja');
    });

    widget.destroy();
  });

  it('membatalkan permintaan lama lewat AbortSignal ketika query baru dikirim', async () => {
    const seenSignals: AbortSignal[] = [];
    const fetchMock = vi.fn<typeof fetch>((input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (init?.signal) seenSignals.push(init.signal);

      if (url.includes('lambat')) {
        return new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            reject(new DOMException('Aborted', 'AbortError'));
          });
        });
      }
      return Promise.resolve(new Response(JSON.stringify(['Hasil Cepat']), { status: 200 }));
    });
    vi.stubGlobal('fetch', fetchMock);

    root = document.createElement('div');
    document.body.append(root);
    const widget = mountAsyncSearchWidget(root);

    const inputEl = getByLabelText(root, 'Kata Kunci');
    fireEvent.input(inputEl, { target: { value: 'lambat' } });
    fireEvent.click(getByRole(root, 'button', { name: 'Cari' }));

    fireEvent.input(inputEl, { target: { value: 'cepat' } });
    fireEvent.click(getByRole(root, 'button', { name: 'Cari' }));

    await waitFor(() => {
      expect(root.textContent).toContain('Hasil Cepat');
    });
    expect(seenSignals[0]?.aborted).toBe(true);
    expect(seenSignals[1]?.aborted).toBe(false);

    widget.destroy();
  });

  it('menolak payload HTTP 200 yang bukan array string dan menampilkan alert aman', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () =>
      new Response(JSON.stringify({ wrongShape: true }), { status: 200 }),
    );
    vi.stubGlobal('fetch', fetchMock);

    root = document.createElement('div');
    document.body.append(root);
    const widget = mountAsyncSearchWidget(root);

    fireEvent.input(getByLabelText(root, 'Kata Kunci'), { target: { value: 'uji' } });
    fireEvent.click(getByRole(root, 'button', { name: 'Cari' }));

    await waitFor(() => {
      expect(getByRole(root, 'alert').textContent).toContain('array string');
    });

    widget.destroy();
  });
});
