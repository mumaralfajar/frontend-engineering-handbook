// File: src/app/error.tsx
'use client';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <section role="alert">
      <h2>Terjadi kendala saat memuat rute</h2>
      <p>{error.message}</p>
      <button type="button" onClick={reset}>
        Coba Lagi
      </button>
    </section>
  );
}
