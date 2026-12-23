// File: test/capstone-nusamarket-m3.test.tsx
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { NextRequest } from 'next/server';
import { useState } from 'react';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import NusaRouteError from '../src/app/error';
import { nusaTelemetryEvents, onRequestError, register } from '../src/instrumentation';
import { proxy } from '../src/proxy';
import {
  maskCustomerEmail,
  requireAuthenticatedSession,
  resolveNusaSessionSecret,
  signNusaSession,
} from '../src/server/session-dal';

function MswOrderProbe() {
  const [statusText, setStatusText] = useState('');
  async function load() {
    const res = await fetch('https://nusamarket.test/api/v1/orders/ping');
    const json = (await res.json()) as { status: string };
    setStatusText(json.status);
  }
  return (
    <div>
      <button type="button" onClick={load}>
        Cek Status API
      </button>
      {statusText && <p data-testid="msw-probe-result">{statusText}</p>}
    </div>
  );
}

const server = setupServer(
  http.get('https://nusamarket.test/api/v1/orders/ping', () =>
    HttpResponse.json({ status: 'HEALTHY_M3' }),
  ),
);

beforeAll(() => server.listen());
beforeEach(() => {
  nusaTelemetryEvents.length = 0;
});
afterEach(() => {
  server.resetHandlers();
  vi.unstubAllEnvs();
  cleanup();
});
afterAll(() => server.close());

describe('Capstone NusaMarket Milestone M3 — Proxy CSP Nonce, DAL Auth, MSW 3 & OTel', () => {
  it('menerbitkan CSP nonce dinamis dan me-redirect /account tanpa cookie di proxy.ts', () => {
    const redirectRes = proxy(new NextRequest('https://nusamarket.test/account'));
    expect(redirectRes.status).toBe(307);
    expect(redirectRes.headers.get('location')).toContain('auth=required');

    const okRes = proxy(new NextRequest('https://nusamarket.test/products'));
    const nonce = okRes.headers.get('x-nonce');
    const csp = okRes.headers.get('Content-Security-Policy') ?? '';
    expect(nonce).toBeTruthy();
    expect(csp).toContain(`script-src 'self' 'nonce-${nonce}' 'strict-dynamic'`);
    expect(csp).toContain(`style-src 'self' 'nonce-${nonce}'`);
    expect(csp).not.toContain("'unsafe-inline'");
  });

  it('memverifikasi ulang sesi di DAL, gagal tertutup tanpa SESSION_SECRET di production, dan masking email UU PDP', async () => {
    await expect(requireAuthenticatedSession('forged.token')).rejects.toThrow(/UNAUTHORIZED/);

    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('SESSION_SECRET', '');
    expect(() => resolveNusaSessionSecret()).toThrow(/SESSION_SECRET/);
    vi.unstubAllEnvs();

    const validToken = signNusaSession({
      userId: 'cust-nusa-01',
      role: 'CUSTOMER',
      email: 'sari.putri@nusamarket.test',
      exp: Date.now() + 60_000,
    });
    const claims = await requireAuthenticatedSession(validToken);
    expect(claims.userId).toBe('cust-nusa-01');
    expect(maskCustomerEmail(claims.email)).toBe('sa***@nusamarket.test');
  });

  it('menguji pulau Client memakai MSW 3 setupServer dan error.tsx + instrumentation.ts', async () => {
    const user = userEvent.setup();
    render(<MswOrderProbe />);
    await user.click(screen.getByRole('button', { name: /cek status api/i }));
    await waitFor(() => {
      expect(screen.getByTestId('msw-probe-result').textContent).toBe('HEALTHY_M3');
    });

    const resetSpy = vi.fn();
    render(<NusaRouteError error={Object.assign(new Error('Err'), { digest: 'DIG-M3' })} reset={resetSpy} />);
    await user.click(screen.getByRole('button', { name: /coba lagi/i }));
    expect(resetSpy).toHaveBeenCalledTimes(1);

    register();
    onRequestError(
      new Error('Server fault'),
      { path: '/checkout', method: 'POST', headers: { cookie: 'nusamarket_session=secret' } },
      { routerKind: 'App Router', routePath: '/checkout', routeType: 'route', revalidateReason: undefined },
    );
    expect(nusaTelemetryEvents[0]).toEqual({ event: 'otel.register', service: 'nusamarket-web' });
    expect((nusaTelemetryEvents[1] as Record<string, unknown>)['cookie']).toBe('[REDACTED_UU_PDP]');
  });
});
