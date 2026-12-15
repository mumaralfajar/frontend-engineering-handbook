// File: test/error-retry-panel.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { ErrorRetryPanel } from '../src/error-retry-panel.tsx';

const server = setupServer(
  http.options('https://api.antrerapi.test/*', () =>
    new HttpResponse(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, OPTIONS',
      },
    }),
  ),
  http.get('https://api.antrerapi.test/v1/slots', () =>
    HttpResponse.json({ slots: ['09:00', '10:00'] }),
  ),
);

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => {
  server.resetHandlers();
  cleanup();
});
afterAll(() => server.close());

describe('Latihan 3 · ErrorRetryPanel + MSW 3', () => {
  it('menampilkan alert saat 500 lalu pulih ketika Muat ulang diklik', async () => {
    server.use(
      http.get(
        'https://api.antrerapi.test/v1/slots',
        () => HttpResponse.json({ detail: 'Down' }, { status: 500 }),
        { once: true },
      ),
    );

    const user = userEvent.setup();
    render(<ErrorRetryPanel />);

    expect((await screen.findByRole('alert')).textContent).toContain('HTTP 500');
    await user.click(screen.getByRole('button', { name: 'Muat ulang' }));
    expect(await screen.findByText('09:00')).toBeTruthy();
  });
});
