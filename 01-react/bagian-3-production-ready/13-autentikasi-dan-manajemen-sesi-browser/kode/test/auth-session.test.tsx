// File: test/auth-session.test.tsx
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  buildKeycloakAuthorizeUrl,
  deriveCodeChallengeS256,
  generateCodeVerifier,
} from '../src/auth/pkce.ts';
import {
  API_BASE_URL,
  createAuthFetchClient,
  createInMemoryTokenStore,
  logoutSession,
  refreshViaBffCookie,
} from '../src/auth/session-client.ts';
import { SessionConsole } from '../src/components/session-console.tsx';
import {
  authHandlers,
  getRefreshCallCount,
  resetAuthMockState,
  resolveCorsHeaders,
} from '../src/mocks/auth-handlers.ts';

const server = setupServer(...authHandlers);

beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' });
});

beforeEach(() => {
  resetAuthMockState();
  localStorage.clear();
  sessionStorage.clear();
});

afterEach(() => {
  server.resetHandlers();
  cleanup();
});

afterAll(() => {
  server.close();
});

describe('Modul 13 · Autentikasi OIDC PKCE & Single-Flight Refresh', () => {
  it('membangkitkan code_verifier & code_challenge S256 RFC 7636 serta URL Keycloak PKCE valid', async () => {
    const verifier = generateCodeVerifier();
    const challenge = await deriveCodeChallengeS256(verifier);

    expect(verifier).toMatch(/^[A-Za-z0-9_-]{43,}$/);
    expect(challenge).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(challenge).not.toBe(verifier);

    const url = new URL(
      buildKeycloakAuthorizeUrl({
        issuerUrl: 'http://localhost:18180/realms/antrerapi',
        clientId: 'antrerapi-console',
        redirectUri: 'http://localhost:5173/callback',
        codeChallenge: challenge,
        state: 'state-123',
      }),
    );

    expect(url.searchParams.get('response_type')).toBe('code');
    expect(url.searchParams.get('code_challenge_method')).toBe('S256');
    expect(url.searchParams.get('code_challenge')).toBe(challenge);
  });

  it('menggabungkan 5 request paralel yang mendapat 401 menjadi TEPAT 1 kali refresh (Single-Flight)', async () => {
    const tokenStore = createInMemoryTokenStore('expired-token');
    const client = createAuthFetchClient({
      tokenStore,
      refreshSession: refreshViaBffCookie,
    });

    const ids = ['AR-101', 'AR-102', 'AR-103', 'AR-104', 'AR-105'];
    const responses = await Promise.all(
      ids.map((id) => client.authorizedFetch(`${API_BASE_URL}/bookings/${id}`)),
    );

    expect(responses.every((res) => res.status === 200)).toBe(true);
    expect(getRefreshCallCount()).toBe(1);
    expect(tokenStore.getAccessToken()).toBe('fresh-token-v1');
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
  });

  it('membersihkan token memori dan cache TanStack Query saat logout (BR-01)', async () => {
    const user = userEvent.setup();
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    queryClient.setQueryData(['tenant', 'salon-melati', 'bookings'], [{ id: 'AR-101' }]);

    render(
      <QueryClientProvider client={queryClient}>
        <SessionConsole />
      </QueryClientProvider>,
    );

    await user.click(screen.getByRole('button', { name: 'Kirim 5 Request Paralel (401 → 1 Refresh)' }));
    expect(await screen.findByText('AR-101: Pelanggan AR-101')).toBeTruthy();
    expect(getRefreshCallCount()).toBe(1);

    await user.click(screen.getByRole('button', { name: 'Logout & Bersihkan Sesi' }));
    expect((await screen.findByRole('status')).textContent).toContain('dibersihkan');
    expect(queryClient.getQueryData(['tenant', 'salon-melati', 'bookings'])).toBeUndefined();

    const store = createInMemoryTokenStore('secret-token');
    await logoutSession({ tokenStore: store, queryClient });
    expect(store.getAccessToken()).toBeNull();
  });

  it('tidak menghidupkan kembali token jika logout terjadi saat refresh masih pending', async () => {
    let resolveRefresh!: (token: string) => void;
    const tokenStore = createInMemoryTokenStore('expired-token');
    const queryClient = new QueryClient();
    const client = createAuthFetchClient({
      tokenStore,
      refreshSession: () =>
        new Promise<string>((resolve) => {
          resolveRefresh = resolve;
        }),
    });

    const pendingRefresh = client.runSingleFlightRefresh();
    await logoutSession({
      tokenStore,
      queryClient,
      invalidateSession: client.invalidateSession,
    });
    resolveRefresh('late-fresh-token');

    await expect(pendingRefresh).rejects.toThrow(/diakhiri/);
    expect(tokenStore.getAccessToken()).toBeNull();
  });

  it('memakai token terbaru tanpa refresh ganda bila token sudah dirotasi request sebelumnya', async () => {
    const tokenStore = createInMemoryTokenStore('expired-token');
    const client = createAuthFetchClient({
      tokenStore,
      refreshSession: refreshViaBffCookie,
    });

    const first = await client.authorizedFetch(`${API_BASE_URL}/bookings/AR-101`);
    expect(first.status).toBe(200);
    expect(getRefreshCallCount()).toBe(1);

    // Simulasikan pemanggil lain yang masih memegang token lama di memori sebelum rotasi
    const staleStore = createInMemoryTokenStore('expired-token');
    const staleClient = createAuthFetchClient({
      tokenStore: staleStore,
      refreshSession: async () => {
        staleStore.setAccessToken('fresh-token-v1');
        return 'fresh-token-v1';
      },
    });
    staleStore.setAccessToken('fresh-token-v1');
    const second = await staleClient.authorizedFetch(`${API_BASE_URL}/bookings/AR-102`);
    expect(second.status).toBe(200);
    expect(getRefreshCallCount()).toBe(1);
  });

  it('menolak pengiriman bearer token atau cookie ke origin asing yang tidak ada di allowlist', async () => {
    const tokenStore = createInMemoryTokenStore('secret-token');
    const client = createAuthFetchClient({
      tokenStore,
      refreshSession: refreshViaBffCookie,
    });

    await expect(client.authorizedFetch('https://evil.example/steal')).rejects.toThrow(
      /Origin tidak dipercaya/,
    );
    await expect(client.authorizedFetch('//evil.example/steal')).rejects.toThrow(
      /Origin tidak dipercaya/,
    );
  });

  it('mengembalikan header CORS origin eksplisit dengan credentials dan menolak wildcard', () => {
    const allowedHeaders = resolveCorsHeaders('https://app.antrerapi.test');
    expect(allowedHeaders['Access-Control-Allow-Origin']).toBe('https://app.antrerapi.test');
    expect(allowedHeaders['Access-Control-Allow-Credentials']).toBe('true');
    expect(allowedHeaders['Vary']).toBe('Origin');

    const deniedHeaders = resolveCorsHeaders('https://evil.example');
    expect(deniedHeaders['Access-Control-Allow-Origin']).toBeUndefined();
    expect(deniedHeaders['Access-Control-Allow-Credentials']).toBeUndefined();
  });
});
