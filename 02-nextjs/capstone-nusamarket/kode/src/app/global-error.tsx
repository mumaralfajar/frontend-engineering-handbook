// File: src/app/global-error.tsx
'use client';

export default function NusaGlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="id">
      <body>
        <main role="alert">
          <h1>Gangguan Sistem NusaMarket</h1>
          {error.digest && <p>Digest: {error.digest}</p>}
          <button type="button" onClick={() => reset()}>
            Muat Ulang
          </button>
        </main>
      </body>
    </html>
  );
}
