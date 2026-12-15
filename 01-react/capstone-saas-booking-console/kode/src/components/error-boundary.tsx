// File: src/components/error-boundary.tsx
import type { ReactNode } from 'react';
import { ErrorBoundary as ReactErrorBoundary, type FallbackProps } from 'react-error-boundary';
import { redactCapstoneTelemetry } from '../observability/capstone-otel.ts';

interface ErrorBoundaryProps {
  children: ReactNode;
  onRetry?: (() => void) | undefined;
  onTelemetryError?: ((safeMessage: string) => void) | undefined;
}

function CapstoneFallback({ error, resetErrorBoundary }: FallbackProps) {
  const safeMessage =
    error instanceof Error
      ? redactCapstoneTelemetry(error.message)
      : 'Terjadi gangguan pada widget.';
  return (
    <div className="error-banner" role="alert">
      <p>Terjadi kesalahan: {safeMessage}</p>
      <button type="button" className="secondary" onClick={resetErrorBoundary}>
        Muat ulang
      </button>
    </div>
  );
}

export function ErrorBoundary({ children, onRetry, onTelemetryError }: ErrorBoundaryProps) {
  return (
    <ReactErrorBoundary
      FallbackComponent={CapstoneFallback}
      onError={(error) => {
        const msg = error instanceof Error ? error.message : String(error);
        onTelemetryError?.(redactCapstoneTelemetry(msg));
      }}
      {...(onRetry ? { onReset: onRetry } : {})}
    >
      {children}
    </ReactErrorBoundary>
  );
}
