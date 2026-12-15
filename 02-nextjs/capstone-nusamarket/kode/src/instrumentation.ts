// File: src/instrumentation.ts
import type { Instrumentation } from 'next';

export const nusaTelemetryEvents: Record<string, unknown>[] = [];

export function register() {
  nusaTelemetryEvents.push({
    event: 'otel.register',
    service: 'nusamarket-web',
  });
}

export const onRequestError: Instrumentation.onRequestError = (err, request, context) => {
  const digest =
    typeof err === 'object' && err !== null && 'digest' in err
      ? String((err as { digest?: unknown }).digest ?? '')
      : '';

  nusaTelemetryEvents.push({
    event: 'next.request.error',
    path: request.path,
    method: request.method,
    routerKind: context.routerKind,
    routePath: context.routePath,
    digest,
    traceparent: '00-11112222333344445555666677778888-aaaabbbbccccdddd-01',
    cookie: request.headers['cookie'] ? '[REDACTED_UU_PDP]' : '',
  });
};
