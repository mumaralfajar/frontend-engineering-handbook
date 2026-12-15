// File: test/testing-pyramid.test.tsx
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { applyVoucherAction } from '../src/app/actions/voucher-actions';
import { EditorialCardRsc } from '../src/components/editorial-card-rsc';
import { VoucherCheckerIsland } from '../src/components/voucher-checker-island';

const server = setupServer(
  http.get('/api/v1/vouchers/check', ({ request }) => {
    const code = new URL(request.url).searchParams.get('code');
    if (code === 'GAYO15') {
      return HttpResponse.json({ discountIdr: 15000 });
    }
    return HttpResponse.json({ error: 'Not found' }, { status: 404 });
  }),
);

beforeAll(() => server.listen());
afterEach(() => {
  server.resetHandlers();
  cleanup();
});
afterAll(() => server.close());

describe('Modul 15 Next.js — Piramida Testing: Unit, MSW 3 & Async RSC', () => {
  it('menguji Server Action & DAL murni di Vitest tanpa boot Next.js', async () => {
    const fd = new FormData();
    fd.set('subtotalIdr', '85000');
    fd.set('voucherCode', 'GAYO15');
    const res = await applyVoucherAction(fd);
    expect(res).toEqual({ ok: true, finalTotalIdr: 70000 });
  });

  it('menguji Client Component dengan MSW 3 setupServer untuk skenario 200 dan 404', async () => {
    const user = userEvent.setup();
    render(<VoucherCheckerIsland />);

    await user.click(screen.getByRole('button', { name: /cek voucher/i }));
    await waitFor(() => {
      expect(screen.getByTestId('voucher-result').textContent).toContain('15.000');
    });

    const input = screen.getByLabelText(/kode voucher/i);
    await user.clear(input);
    await user.type(input, 'TIDAKADA');
    await user.click(screen.getByRole('button', { name: /cek voucher/i }));
    await waitFor(() => {
      expect(screen.getByTestId('voucher-result').textContent).toContain('tidak ditemukan');
    });
  });

  it('menguji async Server Component terisolasi dengan await sebelum render', async () => {
    const jsx = await EditorialCardRsc({ slug: 'jejak-kopi-gayo' });
    render(jsx);
    expect(screen.getByTestId('editorial-rsc-card').textContent).toContain('Jejak Kopi Arabika Gayo');
  });
});
