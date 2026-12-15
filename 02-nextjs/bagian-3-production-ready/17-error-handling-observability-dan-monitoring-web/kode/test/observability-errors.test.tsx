// File: test/observability-errors.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import RouteError from '../src/app/error';
import { onRequestError, register, telemetrySink } from '../src/instrumentation';
import { createTraceparent, parseTraceparent } from '../src/lib/telemetry';

beforeEach(() => {
  telemetrySink.length = 0;
});

afterEach(() => {
  cleanup();
});

describe('Modul 17 Next.js — Error Boundaries, instrumentation.ts & OTel', () => {
  it('menampilkan digest pada error.tsx dan memanggil reset() saat diklik', async () => {
    const user = userEvent.setup();
    const reset = vi.fn();
    const err = Object.assign(new Error('DB timeout'), { digest: 'DIGEST-NM-17' });

    render(<RouteError error={err} reset={reset} />);
    expect(screen.getByTestId('error-digest').textContent).toContain('DIGEST-NM-17');

    await user.click(screen.getByRole('button', { name: /coba lagi/i }));
    expect(reset).toHaveBeenCalledTimes(1);
  });

  it('mencatat register() dan onRequestError() dengan PII ter-redaksi serta traceparent W3C', () => {
    register();
    expect(telemetrySink[0]).toEqual({ event: 'otel.register', service: 'nusamarket-web' });

    const err = Object.assign(new Error('Upstream 500'), { digest: 'DIG-99' });
    onRequestError(
      err,
      { path: '/checkout', method: 'POST', headers: { cookie: 'secret=abc' } },
      { routerKind: 'App Router', routePath: '/checkout', routeType: 'route', revalidateReason: undefined },
    );

    const last = telemetrySink[1] as Record<string, unknown>;
    expect(last['cookie']).toBe('[REDACTED_UU_PDP]');
    expect(last['digest']).toBe('DIG-99');

    const tp = createTraceparent('11112222333344445555666677778888', 'aaaabbbbccccdddd');
    expect(parseTraceparent(tp)?.traceId).toBe('11112222333344445555666677778888');
  });
});
