// File: src/observability/error-reporter.ts
export interface TelemetryErrorEvent {
  source: 'error-boundary' | 'window-error' | 'unhandledrejection';
  widgetName?: string;
  message: string;
  tenantSlug: string;
  traceparent?: string;
  timestampIso: string;
}

const NIK_PATTERN = /\b\d{16}\b/g;
const PHONE_PATTERN = /\b(?:\+62|0)8\d{7,11}\b/g;
const EMAIL_PATTERN = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
const BEARER_PATTERN = /Bearer\s+[A-Za-z0-9._-]+/gi;

export function redactSensitiveText(raw: string): string {
  return raw
    .replace(NIK_PATTERN, '[NIK-DISENSOR]')
    .replace(PHONE_PATTERN, '[TELEPON-DISENSOR]')
    .replace(EMAIL_PATTERN, '[EMAIL-DISENSOR]')
    .replace(BEARER_PATTERN, 'Bearer [TOKEN-DISENSOR]');
}

export function buildErrorReport({
  error,
  source,
  tenantSlug,
  widgetName,
  traceparent,
  now = () => new Date(),
}: {
  error: unknown;
  source: TelemetryErrorEvent['source'];
  tenantSlug: string;
  widgetName?: string;
  traceparent?: string;
  now?: () => Date;
}): TelemetryErrorEvent {
  const rawMessage = error instanceof Error ? error.message : String(error);
  return {
    source,
    ...(widgetName ? { widgetName } : {}),
    message: redactSensitiveText(rawMessage),
    tenantSlug,
    ...(traceparent ? { traceparent } : {}),
    timestampIso: now().toISOString(),
  };
}

export function installGlobalErrorCapture({
  tenantSlug,
  onReport,
}: {
  tenantSlug: string;
  onReport: (event: TelemetryErrorEvent) => void;
}): () => void {
  const handleWindowError = (event: ErrorEvent) => {
    onReport(
      buildErrorReport({
        error: event.error ?? event.message,
        source: 'window-error',
        tenantSlug,
      }),
    );
  };

  const handleRejection = (event: PromiseRejectionEvent) => {
    onReport(
      buildErrorReport({
        error: event.reason,
        source: 'unhandledrejection',
        tenantSlug,
      }),
    );
  };

  window.addEventListener('error', handleWindowError);
  window.addEventListener('unhandledrejection', handleRejection);

  return () => {
    window.removeEventListener('error', handleWindowError);
    window.removeEventListener('unhandledrejection', handleRejection);
  };
}
