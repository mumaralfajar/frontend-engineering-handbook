// File: src/instrumentation.ts
import type { Instrumentation } from 'next';
import { createTraceparent, redactTelemetryPayload } from './lib/telemetry';

export const telemetrySink: Record<string, unknown>[] = [];

export function register() {
  telemetrySink.push({
    event: 'otel.register',
    service: 'nusamarket-web',
  });
}

export const onRequestError: Instrumentation.onRequestError = (err, request, context) => {
  const digest =
    typeof err === 'object' && err !== null && 'digest' in err
      ? String((err as { digest?: unknown }).digest ?? '')
      : '';

  const record = redactTelemetryPayload({
    event: 'next.request.error',
    path: request.path,
    method: request.method,
    routerKind: context.routerKind,
    routePath: context.routePath,
    digest,
    traceparent: createTraceparent('11112222333344445555666677778888', 'aaaabbbbccccdddd'),
    cookie: request.headers['cookie'] ?? '',
  });
  telemetrySink.push(record);
};
