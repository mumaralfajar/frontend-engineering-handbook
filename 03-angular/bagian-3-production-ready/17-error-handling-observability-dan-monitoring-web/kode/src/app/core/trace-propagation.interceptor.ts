// File: src/app/core/trace-propagation.interceptor.ts
import type { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { TelemetryService } from './telemetry.service';

export const tracePropagationInterceptor: HttpInterceptorFn = (req, next) => {
  const telemetry = inject(TelemetryService);
  const { traceparent, correlationId } = telemetry.createCorrelationHeaders();
  const tracedReq = req.clone({
    setHeaders: {
      traceparent,
      'X-Correlation-Id': correlationId,
    },
  });
  return next(tracedReq);
};
