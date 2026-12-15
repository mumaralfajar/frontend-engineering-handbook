// File: src/app/error.tsx
'use client';

export default function NusaRouteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <section role="alert" data-testid="nusa-error-boundary">
      <h2>Terjadi gangguan pada halaman NusaMarket</h2>
      {error.digest && <p>Digest: {error.digest}</p>}
      <button type="button" onClick={() => reset()}>
        Coba Lagi
      </button>
    </section>
  );
}
