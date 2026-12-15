// File: src/mfe/remote-widget-loader.tsx
import { type ComponentType, lazy, Suspense, useMemo, useState } from 'react';
import { ErrorBoundary } from 'react-error-boundary';

export function RemoteWidgetLoader({
  remoteName,
  loadComponent,
  onReset,
}: {
  remoteName: string;
  loadComponent: () => Promise<{ default: ComponentType }>;
  onReset?: () => void;
}) {
  const [attempt, setAttempt] = useState(0);
  // React.lazy men-cache Promise yang pernah reject; increment attempt agar retry memicu import ulang.
  const LazyRemote = useMemo(() => lazy(loadComponent), [loadComponent, attempt]);

  return (
    <ErrorBoundary
      fallbackRender={({ resetErrorBoundary }) => (
        <div role="alert" className="error-banner">
          <p>Remote module {remoteName} sedang tidak tersedia. Shell utama tetap berjalan.</p>
          <button type="button" onClick={resetErrorBoundary}>
            Coba muat ulang remote
          </button>
        </div>
      )}
      onReset={() => {
        onReset?.();
        setAttempt((a) => a + 1);
      }}
    >
      <Suspense fallback={<p role="status">Memuat remote {remoteName}...</p>}>
        <LazyRemote />
      </Suspense>
    </ErrorBoundary>
  );
}
