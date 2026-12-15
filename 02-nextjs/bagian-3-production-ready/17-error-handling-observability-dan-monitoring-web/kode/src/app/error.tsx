// File: src/app/error.tsx
'use client';

export default function RouteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <section role="alert" data-testid="route-error-boundary">
      <h2>Terjadi kendala saat memuat halaman NusaMarket</h2>
      {error.digest && <p data-testid="error-digest">Kode referensi: {error.digest}</p>}
      <button type="button" onClick={() => reset()}>
        Coba Lagi
      </button>
    </section>
  );
}
