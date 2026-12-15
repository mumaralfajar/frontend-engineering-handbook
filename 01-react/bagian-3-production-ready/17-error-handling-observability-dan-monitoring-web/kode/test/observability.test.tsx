// File: test/observability.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { App } from '../src/app.tsx';
import {
  buildErrorReport,
  installGlobalErrorCapture,
  type TelemetryErrorEvent,
} from '../src/observability/error-reporter.ts';
import { createWebVitalSample } from '../src/observability/rum-vitals.ts';
import {
  createTraceparent,
  isValidTraceparent,
  tracedFetch,
} from '../src/observability/traceparent.ts';

let lastTraceparent: string | null = null;
let lastTenantHeader: string | null = null;

const server = setupServer(
  http.get('https://api.antrerapi.test/v1/health', ({ request }) => {
    lastTraceparent = request.headers.get('traceparent');
    lastTenantHeader = request.headers.get('X-Tenant-Slug');
    return HttpResponse.json({ ok: true });
  }),
);

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => {
  server.resetHandlers();
  vi.restoreAllMocks();
  cleanup();
  lastTraceparent = null;
  lastTenantHeader = null;
});
afterAll(() => server.close());

describe('Modul 17 · Error Boundaries, PII Redaction, OTel traceparent & RUM', () => {
  it('mengisolasi crash satu widget tanpa merobohkan widget lain lalu pulih lewat tombol retry', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const user = userEvent.setup();
    render(<App />);

    expect(screen.getByText(/Ringkasan omzet hari ini tetap aktif/)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Simulasikan Error Widget Antrean' }));
    expect(screen.getByRole('alert').textContent).toContain('Widget Antrean mengalami gangguan');
    // Widget tetangga tetap hidup (bebas White Screen total)
    expect(screen.getByText(/Ringkasan omzet hari ini tetap aktif/)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Muat ulang widget Antrean' }));
    expect(screen.getByText(/Antrean aktif: 4 pelanggan/)).toBeTruthy();
  });

  it('menyensor PII (NIK, telepon, email, Bearer token) dan menangkap unhandledrejection global', () => {
    const report = buildErrorReport({
      error: new Error(
        'Gagal proses NIK 3171000000000001 telepon 081234568901 email ayu@antrerapi.test Bearer secret-jwt-123',
      ),
      source: 'unhandledrejection',
      tenantSlug: 'salon-melati.antrerapi.test',
    });

    expect(report.message).not.toContain('3171000000000001');
    expect(report.message).not.toContain('081234568901');
    expect(report.message).not.toContain('ayu@antrerapi.test');
    expect(report.message).not.toContain('secret-jwt-123');
    expect(report.message).toContain('[NIK-DISENSOR]');
    expect(report.message).toContain('[TELEPON-DISENSOR]');

    const captured: TelemetryErrorEvent[] = [];
    const uninstall = installGlobalErrorCapture({
      tenantSlug: 'salon-melati.antrerapi.test',
      onReport: (evt) => captured.push(evt),
    });

    const rejectionEvt = new Event('unhandledrejection') as Event & { reason?: unknown };
    Object.defineProperty(rejectionEvt, 'reason', {
      value: new Error('Timeout saat kontak 081299998888'),
    });
    window.dispatchEvent(rejectionEvt);
    uninstall();

    expect(captured).toHaveLength(1);
    expect(captured[0]?.message).toContain('[TELEPON-DISENSOR]');
  });

  it('menyuntikkan header W3C traceparent dan X-Tenant-Slug ke request API serta menilai RUM Core Web Vitals', async () => {
    const traceparent = createTraceparent();
    expect(isValidTraceparent(traceparent)).toBe(true);

    const result = await tracedFetch('https://api.antrerapi.test/v1/health', {
      tenantSlug: 'salon-melati.antrerapi.test',
      traceparent,
    });

    expect(result.response.status).toBe(200);
    expect(lastTraceparent).toBe(traceparent);
    expect(lastTenantHeader).toBe('salon-melati.antrerapi.test');

    expect(createWebVitalSample('LCP', 1800, '/bookings').rating).toBe('good');
    expect(createWebVitalSample('INP', 240, '/bookings').rating).toBe('needs-improvement');
    expect(createWebVitalSample('CLS', 0.3, '/bookings').rating).toBe('poor');
  });
});
