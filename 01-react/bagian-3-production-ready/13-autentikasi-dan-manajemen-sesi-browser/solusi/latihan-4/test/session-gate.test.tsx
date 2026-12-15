// File: test/session-gate.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { SessionGate } from '../src/session-gate.tsx';

const server = setupServer(
  http.options('https://api.antrerapi.test/*', () =>
    new HttpResponse(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      },
    }),
  ),
  http.options('https://auth.antrerapi.test/*', () =>
    new HttpResponse(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      },
    }),
  ),
  http.get('https://api.antrerapi.test/me', ({ request }) => {
    if (request.headers.get('Authorization') !== 'Bearer valid-2') {
      return HttpResponse.json({ message: 'expired' }, { status: 401 });
    }
    return HttpResponse.json({ name: 'Ayu' });
  }),
  http.post('https://auth.antrerapi.test/refresh', () =>
    HttpResponse.json({ access_token: 'valid-2' }),
  ),
);

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => {
  server.resetHandlers();
  cleanup();
});
afterAll(() => server.close());

describe('Latihan 4 · SessionGate', () => {
  it('otomatis refresh saat 401 dan menampilkan alert login ulang jika refresh ditolak', async () => {
    const user = userEvent.setup();
    render(<SessionGate />);

    await user.click(screen.getByRole('button', { name: 'Muat profil' }));
    expect((await screen.findByRole('status')).textContent).toBe('Halo, Ayu');

    server.use(
      http.get('https://api.antrerapi.test/me', () =>
        HttpResponse.json({ message: 'expired' }, { status: 401 }),
      ),
      http.post('https://auth.antrerapi.test/refresh', () =>
        HttpResponse.json({ message: 'revoked' }, { status: 401 }),
      ),
    );

    await user.click(screen.getByRole('button', { name: 'Muat profil' }));
    expect((await screen.findByRole('alert')).textContent).toContain('login ulang');
  });
});
