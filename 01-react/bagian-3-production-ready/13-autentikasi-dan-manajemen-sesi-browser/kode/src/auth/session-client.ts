// File: src/auth/session-client.ts
import type { QueryClient } from '@tanstack/react-query';

export const AUTH_BASE_URL = 'https://auth.antrerapi.test/v1';
export const API_BASE_URL = 'https://api.antrerapi.test/v1';

export const DEFAULT_ALLOWED_AUTH_ORIGINS: readonly string[] = [
  'https://auth.antrerapi.test',
  'https://api.antrerapi.test',
];

export function assertTrustedAuthUrl(
  url: string,
  allowedOrigins: readonly string[] = DEFAULT_ALLOWED_AUTH_ORIGINS,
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
    throw new Error(`URL autentikasi tidak valid: ${url}`);
  }
  if (!allowedOrigins.includes(parsed.origin)) {
    throw new Error(`Origin tidak dipercaya untuk pengiriman kredensial: ${parsed.origin}`);
  }
}

export interface InMemoryTokenStore {
  getAccessToken: () => string | null;
  setAccessToken: (token: string | null) => void;
  clear: () => void;
}

export function createInMemoryTokenStore(initialToken: string | null = null): InMemoryTokenStore {
  // Token hanya hidup di closure JS (memori), tidak pernah menyentuh localStorage/sessionStorage.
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

export function createAuthFetchClient({
  tokenStore,
  refreshSession,
  onSessionExpired,
  allowedOrigins = DEFAULT_ALLOWED_AUTH_ORIGINS,
}: {
  tokenStore: InMemoryTokenStore;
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
            throw new Error('Sesi telah diakhiri sebelum refresh selesai.');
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
    assertTrustedAuthUrl(url, allowedOrigins);
    const sendWithToken = (token: string | null) => {
      const headers = new Headers(init.headers);
      if (token) {
        headers.set('Authorization', `Bearer ${token}`);
      }
      return fetch(url, {
        ...init,
        credentials: 'include',
        headers,
      });
    };

    const sentToken = tokenStore.getAccessToken();
    const initialResponse = await sendWithToken(sentToken);
    if (initialResponse.status !== 401) {
      return initialResponse;
    }

    // Jika request lain sudah memperbarui token selama request ini masih di jaringan, pakai token baru tanpa refresh ganda.
    const latestToken = tokenStore.getAccessToken();
    const nextToken =
      latestToken && latestToken !== sentToken ? latestToken : await runSingleFlightRefresh();

    const retryResponse = await sendWithToken(nextToken);
    if (retryResponse.status === 401) {
      tokenStore.clear();
      onSessionExpired?.();
    }
    return retryResponse;
  }

  return { authorizedFetch, runSingleFlightRefresh, invalidateSession };
}

export async function refreshViaBffCookie(): Promise<string> {
  const response = await fetch(`${AUTH_BASE_URL}/token/refresh`, {
    method: 'POST',
    credentials: 'include',
  });
  if (!response.ok) {
    throw new Error(`Refresh sesi gagal (HTTP ${response.status}).`);
  }
  const payload = (await response.json()) as { access_token: string };
  return payload.access_token;
}

export async function logoutSession({
  tokenStore,
  queryClient,
  invalidateSession,
}: {
  tokenStore: InMemoryTokenStore;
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
    await fetch(`${AUTH_BASE_URL}/logout`, {
      method: 'POST',
      credentials: 'include',
    });
  } catch {
    // Tetap bersihkan state lokal meskipun endpoint logout gagal dijangkau.
  }
}
