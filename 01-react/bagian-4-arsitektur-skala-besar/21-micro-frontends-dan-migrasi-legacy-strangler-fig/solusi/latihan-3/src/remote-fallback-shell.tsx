// File: src/remote-fallback-shell.tsx
import { type ComponentType, lazy, Suspense, useMemo, useState } from 'react';
import { ErrorBoundary } from 'react-error-boundary';

export function RemoteFallbackShell({
  loader,
  onReset,
}: {
  loader: () => Promise<{ default: ComponentType }>;
  onReset?: () => void;
}) {
  const [attempt, setAttempt] = useState(0);
  const Comp = useMemo(() => lazy(loader), [loader, attempt]);
  return (
    <ErrorBoundary
      fallbackRender={({ resetErrorBoundary }) => (
        <div role="alert">
          <p>Remote gagal dimuat.</p>
          <button type="button" onClick={resetErrorBoundary}>
            Muat ulang remote
          </button>
        </div>
      )}
      onReset={() => {
        onReset?.();
        setAttempt((a) => a + 1);
      }}
    >
      <Suspense fallback={<p>Memuat...</p>}>
        <Comp />
      </Suspense>
    </ErrorBoundary>
  );
}
