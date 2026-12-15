// File: src/error-retry-panel.tsx
import { useEffect, useState } from 'react';

export function ErrorRetryPanel() {
  const [items, setItems] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setError(null);
    const res = await fetch('https://api.antrerapi.test/v1/slots');
    if (!res.ok) {
      setError(`Gagal memuat slot (HTTP ${res.status}).`);
      return;
    }
    const data = (await res.json()) as { slots: string[] };
    setItems(data.slots);
  }

  useEffect(() => {
    void load();
  }, []);

  return (
    <div>
      {error ? (
        <div role="alert">
          <p>{error}</p>
          <button type="button" onClick={() => void load()}>
            Muat ulang
          </button>
        </div>
      ) : null}
      <ul>
        {items.map((slot) => (
          <li key={slot}>{slot}</li>
        ))}
      </ul>
    </div>
  );
}
