// File: test/optimistic-checkin-button.test.tsx
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { OptimisticCheckinButton } from '../src/optimistic-checkin-button.tsx';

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
  http.get('https://api.antrerapi.test/slot/AR-102', () =>
    HttpResponse.json({ status: 'MENUNGGU' }),
  ),
  http.post('https://api.antrerapi.test/slot/AR-102/checkin', () =>
    HttpResponse.json({ detail: '409 Slot sudah terisi' }, { status: 409 }),
  ),
);

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => {
  server.resetHandlers();
  cleanup();
});
afterAll(() => server.close());

describe('Latihan 4 · OptimisticCheckinButton', () => {
  it('melakukan rollback status ke MENUNGGU saat server membalas 409', async () => {
    const user = userEvent.setup();
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });

    render(
      <QueryClientProvider client={client}>
        <OptimisticCheckinButton />
      </QueryClientProvider>,
    );

    await waitFor(() => expect(screen.getByTestId('slot-status').textContent).toBe('MENUNGGU'));
    await user.click(screen.getByRole('button', { name: 'Check-in' }));

    expect((await screen.findByRole('alert')).textContent).toContain('409 Slot sudah terisi');
    expect(screen.getByTestId('slot-status').textContent).toBe('MENUNGGU');
  });
});
