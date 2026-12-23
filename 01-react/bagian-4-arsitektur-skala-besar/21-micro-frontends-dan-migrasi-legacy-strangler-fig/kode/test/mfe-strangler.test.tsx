// File: test/mfe-strangler.test.tsx
import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { validateSharedSingleton } from '../src/mfe/federation-contract.ts';
import { RemoteWidgetLoader } from '../src/mfe/remote-widget-loader.tsx';
import { resolveStranglerTarget } from '../src/mfe/strangler-router.ts';
import { registerAntreRapiCheckinElement } from '../src/mfe/web-component-bridge.ts';

afterEach(() => {
  vi.restoreAllMocks();
  cleanup();
});

describe('Modul 21 · Micro-Frontends (MF 2.0), Web Components & Strangler Fig', () => {
  it('memvalidasi kontrak shared React singleton & origin allowlist MF 2.0', () => {
    expect(
      validateSharedSingleton({
        hostReactMajor: 19,
        allowedOrigins: ['https://scheduler.antrerapi.test'],
        remote: {
          name: 'scheduler',
          entryUrl: 'https://scheduler.antrerapi.test/remoteEntry.js',
          sharedReactMajor: 19,
        },
      }).valid,
    ).toBe(true);

    const mismatch = validateSharedSingleton({
      hostReactMajor: 19,
      allowedOrigins: ['https://scheduler.antrerapi.test'],
      remote: {
        name: 'scheduler',
        entryUrl: 'https://scheduler.antrerapi.test/remoteEntry.js',
        sharedReactMajor: 18,
      },
    });
    expect(mismatch.valid).toBe(false);
    expect(mismatch.reason).toContain('singleton React');
  });

  it('mengisolasi remote module yang gagal via ErrorBoundary tanpa merobohkan host shell', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const user = userEvent.setup();
    let fail = true;

    await act(async () => {
      render(
        <RemoteWidgetLoader
          remoteName="scheduler"
          loadComponent={async () => {
            if (fail) throw new Error('remoteEntry.js timeout');
            return { default: () => <p>Remote Scheduler Aktif</p> };
          }}
          onReset={() => {
            fail = false;
          }}
        />,
      );
    });

    expect((await screen.findByRole('alert')).textContent).toContain('tidak tersedia');
    await user.click(screen.getByRole('button', { name: 'Coba muat ulang remote' }));
    expect(await screen.findByText('Remote Scheduler Aktif')).toBeTruthy();
  });

  it('menjembatani widget via Custom Element (Web Components) dan memancarkan CustomEvent', () => {
    registerAntreRapiCheckinElement();
    const el = document.createElement('antrerapi-checkin-widget');
    el.setAttribute('booking-id', 'AR-301');
    document.body.appendChild(el);

    let receivedId = '';
    el.addEventListener('antrerapi:checkin', (evt) => {
      receivedId = (evt as CustomEvent<{ bookingId: string }>).detail.bookingId;
    });

    el.querySelector('button')?.click();
    expect(receivedId).toBe('AR-301');
    el.remove();
  });

  it('menetralkan payload XSS pada atribut booking-id menggunakan DOM API aman (textContent)', () => {
    registerAntreRapiCheckinElement();
    const xssPayload = '<img src=x onerror="window.__xss=true">AR-999';
    const el = document.createElement('antrerapi-checkin-widget');
    el.setAttribute('booking-id', xssPayload);
    document.body.appendChild(el);

    expect(el.querySelector('img')).toBeNull();
    expect(el.querySelector('button')?.textContent).toBe(`Check-in Bridge ${xssPayload}`);
    el.remove();
  });

  it('mengarahkan rute migrasi Strangler Fig ke modern-react hanya untuk prefix & tenant canary', () => {
    const config = {
      modernPrefixes: ['/v2/bookings', '/v2/scheduler'],
      canaryTenants: ['salon-melati.antrerapi.test'],
    };
    expect(
      resolveStranglerTarget({
        pathname: '/v2/bookings',
        tenantSlug: 'salon-melati.antrerapi.test',
        config,
      }),
    ).toBe('modern-react');
    expect(
      resolveStranglerTarget({
        pathname: '/legacy/reports',
        tenantSlug: 'salon-melati.antrerapi.test',
        config,
      }),
    ).toBe('legacy-app');
  });
});
