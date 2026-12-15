// File: src/app/global-error.tsx
'use client';

export default function GlobalError({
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
          {error.digest && <p>Kode referensi: {error.digest}</p>}
          <button type="button" onClick={() => reset()}>
            Muat Ulang Aplikasi
          </button>
        </main>
      </body>
    </html>
  );
}
