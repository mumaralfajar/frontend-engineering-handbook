// File: src/components/session-console.tsx
import { useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import {
  buildKeycloakAuthorizeUrl,
  deriveCodeChallengeS256,
  generateCodeVerifier,
} from '../auth/pkce.ts';
import {
  API_BASE_URL,
  createAuthFetchClient,
  createInMemoryTokenStore,
  logoutSession,
  refreshViaBffCookie,
} from '../auth/session-client.ts';

export function SessionConsole() {
  const queryClient = useQueryClient();
  const tokenStore = useMemo(() => createInMemoryTokenStore('expired-token'), []);
  const authClient = useMemo(
    () =>
      createAuthFetchClient({
        tokenStore,
        refreshSession: refreshViaBffCookie,
        onSessionExpired: () => {
          setStatusMessage('Sesi habis. Silakan login ulang via Keycloak PKCE.');
        },
      }),
    [tokenStore],
  );

  const [authorizeUrl, setAuthorizeUrl] = useState<string | null>(null);
  const [results, setResults] = useState<string[]>([]);
  const [statusMessage, setStatusMessage] = useState<string>('');

  async function handleGeneratePkceUrl() {
    const verifier = generateCodeVerifier();
    const challenge = await deriveCodeChallengeS256(verifier);
    const url = buildKeycloakAuthorizeUrl({
      issuerUrl: 'http://localhost:18180/realms/antrerapi',
      clientId: 'antrerapi-console',
      redirectUri: 'http://localhost:5173/callback',
      codeChallenge: challenge,
      state: crypto.randomUUID(),
    });
    setAuthorizeUrl(url);
    setStatusMessage('URL OAuth 2.0 PKCE (S256) siap.');
  }

  async function handleLoadFiveParallel() {
    setResults([]);
    try {
      const ids = ['AR-101', 'AR-102', 'AR-103', 'AR-104', 'AR-105'];
      const responses = await Promise.all(
        ids.map((id) => authClient.authorizedFetch(`${API_BASE_URL}/bookings/${id}`)),
      );
      const bodies = await Promise.all(
        responses.map(async (res) => {
          if (!res.ok) {
            throw new Error(`HTTP ${res.status}`);
          }
          const data = (await res.json()) as { id: string; customerName: string };
          return `${data.id}: ${data.customerName}`;
        }),
      );
      setResults(bodies);
      setStatusMessage('5 request paralel sukses setelah 1x Single-Flight refresh.');
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Gagal memuat data.');
    }
  }

  async function handleLogout() {
    await logoutSession({
      tokenStore,
      queryClient,
      invalidateSession: authClient.invalidateSession,
    });
    setResults([]);
    setStatusMessage('Token memori & cache TanStack Query dibersihkan.');
  }

  return (
    <div className="app-shell">
      <section className="panel" aria-labelledby="pkce-heading">
        <h2 id="pkce-heading">1. OAuth 2.0 Authorization Code + PKCE (S256)</h2>
        <div className="toolbar">
          <button type="button" onClick={() => void handleGeneratePkceUrl()}>
            Buat URL Login PKCE
          </button>
          <button
            type="button"
            className="secondary"
            onClick={() => void handleLoadFiveParallel()}
          >
            Kirim 5 Request Paralel (401 → 1 Refresh)
          </button>
          <button type="button" className="secondary" onClick={() => void handleLogout()}>
            Logout &amp; Bersihkan Sesi
          </button>
        </div>
        {authorizeUrl ? (
          <p style={{ wordBreak: 'break-all' }}>
            <code>{authorizeUrl}</code>
          </p>
        ) : null}
        <p role="status" className={statusMessage ? 'success-banner' : undefined}>
          {statusMessage}
        </p>
      </section>

      <section className="panel" aria-labelledby="results-heading">
        <h2 id="results-heading">2. Hasil Request Terautentikasi</h2>
        <ul>
          {results.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </section>
    </div>
  );
}
