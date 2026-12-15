// File: test/booking-page-list.test.tsx
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { BookingPageList } from '../src/booking-page-list.tsx';

let hitCountPage1 = 0;

const server = setupServer(
  http.options('https://api.antrerapi.test/*', () =>
    new HttpResponse(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
      },
    }),
  ),
  http.get('https://api.antrerapi.test/demo', ({ request }) => {
    const page = new URL(request.url).searchParams.get('page');
    if (page === '1') {
      hitCountPage1 += 1;
    }
    return HttpResponse.json({
      items: page === '2' ? ['Item Halaman 2'] : ['Item Halaman 1'],
    });
  }),
);

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => {
  hitCountPage1 = 0;
  server.resetHandlers();
  cleanup();
});
afterAll(() => server.close());

describe('Latihan 3 · BookingPageList', () => {
  it('memanfaatkan staleTime cache ketika kembali ke halaman 1', async () => {
    const user = userEvent.setup();
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });

    render(
      <QueryClientProvider client={client}>
        <BookingPageList />
      </QueryClientProvider>,
    );

    expect(await screen.findByText('Item Halaman 1')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Ke halaman 2' }));
    expect(await screen.findByText('Item Halaman 2')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Ke halaman 1' }));
    expect(await screen.findByText('Item Halaman 1')).toBeTruthy();
    expect(hitCountPage1).toBe(1);
  });
});
