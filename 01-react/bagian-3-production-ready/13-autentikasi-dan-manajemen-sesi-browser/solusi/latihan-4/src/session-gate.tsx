// File: src/session-gate.tsx
import { useState } from 'react';

export function SessionGate() {
  const [token, setToken] = useState('expired');
  const [statusText, setStatusText] = useState('Menunggu');
  const [needsRelogin, setNeedsRelogin] = useState(false);

  async function loadProfile() {
    setNeedsRelogin(false);
    let currentToken = token;
    let res = await fetch('https://api.antrerapi.test/me', {
      headers: { Authorization: `Bearer ${currentToken}` },
    });

    if (res.status === 401) {
      const refreshRes = await fetch('https://auth.antrerapi.test/refresh', {
        method: 'POST',
      });
      if (!refreshRes.ok) {
        setNeedsRelogin(true);
        setStatusText('Sesi berakhir, login ulang.');
        return;
      }
      const next = (await refreshRes.json()) as { access_token: string };
      currentToken = next.access_token;
      setToken(currentToken);
      res = await fetch('https://api.antrerapi.test/me', {
        headers: { Authorization: `Bearer ${currentToken}` },
      });
    }

    if (res.ok) {
      const profile = (await res.json()) as { name: string };
      setStatusText(`Halo, ${profile.name}`);
    }
  }

  return (
    <div>
      <button type="button" onClick={() => void loadProfile()}>
        Muat profil
      </button>
      <p role={needsRelogin ? 'alert' : 'status'}>{statusText}</p>
    </div>
  );
}
