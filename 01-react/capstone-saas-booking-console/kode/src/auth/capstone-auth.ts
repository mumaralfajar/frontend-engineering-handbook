// File: src/auth/capstone-auth.ts
import type { QueryClient } from '@tanstack/react-query';

export const CAPSTONE_AUTH_BASE = 'https://auth.antrerapi.test/v1';

export const DEFAULT_CAPSTONE_ALLOWED_ORIGINS: readonly string[] = [
  'https://auth.antrerapi.test',
  'https://api.antrerapi.test',
];

export function assertTrustedCapstoneAuthUrl(
  url: string,
  allowedOrigins: readonly string[] = DEFAULT_CAPSTONE_ALLOWED_ORIGINS,
): void {
  if (url.startsWith('/') && !url.startsWith('//')) {
    return;
  }
  if (url.startsWith('//')) {
    throw new Error(`Origin tidak dipercaya untuk pengiriman kredensial: ${url}`);
  }
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error(`URL autentikasi capstone tidak valid: ${url}`);
  }
  if (!allowedOrigins.includes(parsed.origin)) {
    throw new Error(`Origin tidak dipercaya untuk pengiriman kredensial: ${parsed.origin}`);
  }
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function generateCapstonePkceVerifier(byteLength = 32): string {
  const safeLength = Math.max(32, Math.min(96, Math.floor(byteLength)));
  const bytes = new Uint8Array(safeLength);
  crypto.getRandomValues(bytes);
  return toBase64Url(bytes);
}

export async function deriveCapstonePkceChallengeS256(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  return toBase64Url(new Uint8Array(digest));
}

export interface CapstoneTokenStore {
  getAccessToken: () => string | null;
  setAccessToken: (token: string | null) => void;
  clear: () => void;
}

export function createCapstoneTokenStore(initialToken: string | null = null): CapstoneTokenStore {
  let accessToken: string | null = initialToken;
  return {
    getAccessToken: () => accessToken,
    setAccessToken: (token) => {
      accessToken = token;
    },
    clear: () => {
      accessToken = null;
    },
  };
}

export function createCapstoneAuthClient({
  tokenStore,
  refreshSession,
  onSessionExpired,
  allowedOrigins = DEFAULT_CAPSTONE_ALLOWED_ORIGINS,
}: {
  tokenStore: CapstoneTokenStore;
  refreshSession: () => Promise<string>;
  onSessionExpired?: () => void;
  allowedOrigins?: readonly string[];
}) {
  let inFlightRefresh: Promise<string> | null = null;
  let sessionEpoch = 0;

  function invalidateSession(): void {
    sessionEpoch += 1;
    inFlightRefresh = null;
    tokenStore.clear();
  }

  function runSingleFlightRefresh(): Promise<string> {
    if (!inFlightRefresh) {
      const startEpoch = sessionEpoch;
      inFlightRefresh = refreshSession()
        .then((nextToken) => {
          if (sessionEpoch !== startEpoch) {
            throw new Error('Sesi diakhiri sebelum refresh selesai.');
          }
          tokenStore.setAccessToken(nextToken);
          return nextToken;
        })
        .catch((err: unknown) => {
          if (sessionEpoch === startEpoch) {
            tokenStore.clear();
            onSessionExpired?.();
          }
          throw err;
        })
        .finally(() => {
          if (sessionEpoch === startEpoch) {
            inFlightRefresh = null;
          }
        });
    }
    return inFlightRefresh;
  }

  async function authorizedFetch(url: string, init: RequestInit = {}): Promise<Response> {
    assertTrustedCapstoneAuthUrl(url, allowedOrigins);
    const sendWithToken = (token: string | null) => {
      const headers = new Headers(init.headers);
      if (token) {
        headers.set('Authorization', `Bearer ${token}`);
      }
      return fetch(url, { ...init, credentials: 'include', headers });
    };

    const sentToken = tokenStore.getAccessToken();
    const res = await sendWithToken(sentToken);
    if (res.status !== 401) {
      return res;
    }

    const latestToken = tokenStore.getAccessToken();
    const nextToken =
      latestToken && latestToken !== sentToken ? latestToken : await runSingleFlightRefresh();

    const retryRes = await sendWithToken(nextToken);
    if (retryRes.status === 401) {
      tokenStore.clear();
      onSessionExpired?.();
    }
    return retryRes;
  }

  return { authorizedFetch, runSingleFlightRefresh, invalidateSession };
}

export async function refreshCapstoneSessionViaBff(): Promise<string> {
  const res = await fetch(`${CAPSTONE_AUTH_BASE}/auth/refresh`, {
    method: 'POST',
    credentials: 'include',
  });
  if (!res.ok) {
    throw new Error(`Refresh sesi gagal (HTTP ${res.status}).`);
  }
  const data = (await res.json()) as { access_token: string };
  return data.access_token;
}

export async function logoutCapstoneSession({
  tokenStore,
  queryClient,
  invalidateSession,
}: {
  tokenStore: CapstoneTokenStore;
  queryClient: QueryClient;
  invalidateSession?: () => void;
}): Promise<void> {
  if (invalidateSession) {
    invalidateSession();
  } else {
    tokenStore.clear();
  }
  queryClient.clear();
  try {
    await fetch(`${CAPSTONE_AUTH_BASE}/auth/logout`, {
      method: 'POST',
      credentials: 'include',
    });
  } catch {
    // Tetap bersihkan state lokal meskipun endpoint logout gagal dijangkau.
  }
}
