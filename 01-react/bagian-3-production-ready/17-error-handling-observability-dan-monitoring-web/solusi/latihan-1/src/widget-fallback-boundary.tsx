// File: src/widget-fallback-boundary.tsx
import type { ReactNode } from 'react';
import { ErrorBoundary } from 'react-error-boundary';

export function WidgetFallbackBoundary({
  title,
  onReset,
  children,
}: {
  title: string;
  onReset?: () => void;
  children: ReactNode;
}) {
  return (
    <ErrorBoundary
      fallbackRender={({ error, resetErrorBoundary }) => (
        <div role="alert">
          <p>
            {title} gagal dimuat: {error instanceof Error ? error.message : 'Error'}
          </p>
          <button type="button" onClick={resetErrorBoundary}>
            Coba muat ulang
          </button>
        </div>
      )}
      {...(onReset ? { onReset } : {})}
    >
      {children}
    </ErrorBoundary>
  );
}
