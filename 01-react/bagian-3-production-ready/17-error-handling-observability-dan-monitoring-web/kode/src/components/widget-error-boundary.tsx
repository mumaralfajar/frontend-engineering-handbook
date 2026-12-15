// File: src/components/widget-error-boundary.tsx
import type { ReactNode } from 'react';
import { ErrorBoundary, type FallbackProps } from 'react-error-boundary';
import { buildErrorReport, type TelemetryErrorEvent } from '../observability/error-reporter.ts';

function WidgetFallback({
  widgetName,
  error,
  resetErrorBoundary,
}: FallbackProps & { widgetName: string }) {
  const safeMessage = error instanceof Error ? error.message : 'Terjadi gangguan pada widget.';
  return (
    <div role="alert" className="error-banner">
      <p>
        <strong>Widget {widgetName} mengalami gangguan:</strong> {safeMessage}
      </p>
      <button type="button" onClick={resetErrorBoundary}>
        Muat ulang widget {widgetName}
      </button>
    </div>
  );
}

export function WidgetErrorBoundary({
  widgetName,
  tenantSlug,
  onReport,
  onReset,
  children,
}: {
  widgetName: string;
  tenantSlug: string;
  onReport?: (event: TelemetryErrorEvent) => void;
  onReset?: () => void;
  children: ReactNode;
}) {
  return (
    <ErrorBoundary
      fallbackRender={(props) => <WidgetFallback {...props} widgetName={widgetName} />}
      onError={(error) => {
        onReport?.(
          buildErrorReport({
            error,
            source: 'error-boundary',
            tenantSlug,
            widgetName,
          }),
        );
      }}
      {...(onReset ? { onReset } : {})}
    >
      {children}
    </ErrorBoundary>
  );
}
