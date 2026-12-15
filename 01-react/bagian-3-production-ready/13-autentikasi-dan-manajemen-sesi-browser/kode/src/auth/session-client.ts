// File: src/auth/session-client.ts
import type { QueryClient } from '@tanstack/react-query';

export const AUTH_BASE_URL = 'https://auth.antrerapi.test/v1';
export const API_BASE_URL = 'https://api.antrerapi.test/v1';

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
}: {
  tokenStore: InMemoryTokenStore;
  refreshSession: () => Promise<string>;
  onSessionExpired?: () => void;
}) {
  let inFlightRefresh: Promise<string> | null = null;

  function runSingleFlightRefresh(): Promise<string> {
    if (!inFlightRefresh) {
      inFlightRefresh = refreshSession()
        .then((nextToken) => {
          tokenStore.setAccessToken(nextToken);
          return nextToken;
        })
        .catch((err: unknown) => {
          tokenStore.clear();
          onSessionExpired?.();
          throw err;
        })
        .finally(() => {
          inFlightRefresh = null;
        });
    }
    return inFlightRefresh;
  }

  async function authorizedFetch(url: string, init: RequestInit = {}): Promise<Response> {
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

    const initialResponse = await sendWithToken(tokenStore.getAccessToken());
    if (initialResponse.status !== 401) {
      return initialResponse;
    }

    const refreshedToken = await runSingleFlightRefresh();
    return sendWithToken(refreshedToken);
  }

  return { authorizedFetch, runSingleFlightRefresh };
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
}: {
  tokenStore: InMemoryTokenStore;
  queryClient: QueryClient;
}): Promise<void> {
  tokenStore.clear();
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
