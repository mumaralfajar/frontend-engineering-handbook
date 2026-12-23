// File: test/capstone-m3.test.tsx
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import axe from 'axe-core';
import { setupServer } from 'msw/node';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { CAPSTONE_API_BASE, postCheckinBooking } from '../src/api/capstone-api.ts';
import {
  createCapstoneAuthClient,
  createCapstoneTokenStore,
  deriveCapstonePkceChallengeS256,
  generateCapstonePkceVerifier,
  logoutCapstoneSession,
  refreshCapstoneSessionViaBff,
} from '../src/auth/capstone-auth.ts';
import { ErrorBoundary } from '../src/components/error-boundary.tsx';
import { TenantProvider } from '../src/context/tenant-context.tsx';
import {
  capstoneHandlers,
  getCapstoneAuthRefreshCount,
  getLastCapstoneTraceparent,
  resetCapstoneMockDb,
  resolveCapstoneCorsHeaders,
} from '../src/mocks/capstone-handlers.ts';
import { isValidCapstoneTraceparent } from '../src/observability/capstone-otel.ts';
import { createConsoleRoutes } from '../src/router.tsx';
import {
  canPerformCapstoneAction,
  maskCapstoneNik,
  sanitizeCapstoneNote,
} from '../src/security/capstone-security.ts';

const server = setupServer(...capstoneHandlers);

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
beforeEach(() => resetCapstoneMockDb());
afterEach(() => {
  server.resetHandlers();
  vi.restoreAllMocks();
  cleanup();
});
afterAll(() => server.close());

describe('Capstone AntreRapi Milestone M3 · Auth, RBAC/XSS/UU PDP, RFC 9457, OTel & A11y', () => {
  it('OIDC PKCE + Single-Flight refresh menggabungkan 5 request 401 dan logout membersihkan query cache', async () => {
    const verifier = generateCapstonePkceVerifier();
    const challenge = await deriveCapstonePkceChallengeS256(verifier);
    expect(challenge).toMatch(/^[A-Za-z0-9_-]{43}$/);

    const tokenStore = createCapstoneTokenStore('expired-token');
    const authClient = createCapstoneAuthClient({
      tokenStore,
      refreshSession: refreshCapstoneSessionViaBff,
    });

    const responses = await Promise.all(
      [1, 2, 3, 4, 5].map(() =>
        authClient.authorizedFetch(`${CAPSTONE_API_BASE}/protected-summary`, {
          headers: { 'X-Tenant-Slug': 'salon-melati.antrerapi.test' },
        }),
      ),
    );

    expect(responses.every((r) => r.status === 200)).toBe(true);
    expect(getCapstoneAuthRefreshCount()).toBe(1);

    const qc = new QueryClient();
    qc.setQueryData(['tenant', 'salon-melati.antrerapi.test', 'bookings'], [{ id: 'AR-101' }]);
    await logoutCapstoneSession({
      tokenStore,
      queryClient: qc,
      invalidateSession: authClient.invalidateSession,
    });
    expect(tokenStore.getAccessToken()).toBeNull();
    expect(qc.getQueryData(['tenant', 'salon-melati.antrerapi.test', 'bookings'])).toBeUndefined();

    await expect(
      authClient.authorizedFetch('https://evil.example/steal-token'),
    ).rejects.toThrow(/Origin tidak dipercaya/);

    const corsAllowed = resolveCapstoneCorsHeaders(
      'https://app.antrerapi.test',
      'Content-Type, Authorization',
    );
    expect(corsAllowed['Access-Control-Allow-Origin']).toBe('https://app.antrerapi.test');
    expect(corsAllowed['Access-Control-Allow-Credentials']).toBe('true');

    const corsDenied = resolveCapstoneCorsHeaders(
      'https://evil.example',
      'Content-Type, Authorization',
    );
    expect(corsDenied['Access-Control-Allow-Origin']).toBeUndefined();
  });

  it('menegakkan RBAC/ABAC lintas tenant, sanitasi DOMPurify, masking NIK UU PDP, dan RFC 9457 409/422 + traceparent', async () => {
    expect(
      canPerformCapstoneAction(
        { role: 'OWNER', tenantSlug: 'salon-melati.antrerapi.test' },
        'MANAGE_BILLING',
        'klinik-sehat.antrerapi.test',
      ),
    ).toBe(false);

    const cleanNote = sanitizeCapstoneNote('<strong>VIP</strong><img src=x onerror=alert(1)>');
    expect(cleanNote).toContain('<strong>VIP</strong>');
    expect(cleanNote).not.toContain('onerror');
    expect(maskCapstoneNik('3171000000000001', 'STAFF')).toBe('3171********0001');

    const conflictRes = await postCheckinBooking({
      tenantSlug: 'salon-melati.antrerapi.test',
      bookingId: 'AR-102',
      idempotencyKey: 'idem-409',
    });
    expect(conflictRes.ok).toBe(false);
    if (!conflictRes.ok) {
      expect(conflictRes.problem.status).toBe(409);
      expect(conflictRes.problem.alternativeSlots).toContain('10:30');
    }

    const validationRes = await postCheckinBooking({
      tenantSlug: 'salon-melati.antrerapi.test',
      bookingId: 'AR-422',
      idempotencyKey: 'idem-422',
    });
    expect(validationRes.ok).toBe(false);
    if (!validationRes.ok) {
      expect(validationRes.problem.status).toBe(422);
    }

    const traceHeader = getLastCapstoneTraceparent();
    expect(traceHeader && isValidCapstoneTraceparent(traceHeader)).toBe(true);
  });

  it('ErrorBoundary menyensor PII telemetry dan konsol M3 lulus audit axe-core', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const safeMessages: string[] = [];

    function Crasher(): never {
      throw new Error('Gagal NIK 3171000000000001 kontak 081234568901');
    }

    render(
      <ErrorBoundary onTelemetryError={(msg) => safeMessages.push(msg)}>
        <Crasher />
      </ErrorBoundary>,
    );
    expect(screen.getByRole('alert').textContent).toContain('[NIK-DISENSOR]');
    expect(safeMessages[0]).toContain('[TELEPON-DISENSOR]');
    cleanup();

    const user = userEvent.setup();
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const router = createMemoryRouter(createConsoleRoutes(), { initialEntries: ['/'] });

    let container!: HTMLElement;
    await act(async () => {
      const rendered = render(
        <QueryClientProvider client={qc}>
          <TenantProvider>
            <RouterProvider router={router} />
          </TenantProvider>
        </QueryClientProvider>,
      );
      container = rendered.container;
    });

    await screen.findAllByText(/Ayu Lestari/);
    await user.selectOptions(screen.getByLabelText('Role:'), 'OWNER');
    expect(screen.getByText('Akses Billing OWNER')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Logout Sesi' }));
    expect(screen.getByRole('status').textContent).toContain('Sesi dibersihkan');

    const axeResults = await axe.run(container, {
      rules: { 'color-contrast': { enabled: false } },
    });
    expect(axeResults.violations).toEqual([]);
  });
});
