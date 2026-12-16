// File: src/app/app.config.ts
import {
  provideHttpClient,
  withFetch,
  withInterceptors,
  withXsrfConfiguration,
} from '@angular/common/http';
import {
  type ApplicationConfig,
  CSP_NONCE,
  ErrorHandler,
  provideZonelessChangeDetection,
} from '@angular/core';
import {
  provideRouter,
  withComponentInputBinding,
  withViewTransitions,
} from '@angular/router';
import { routes } from './app.routes';
import { fincoreRfc9457Interceptor } from './core/fincore-http.interceptor';
import {
  FinCoreGlobalErrorHandler,
  traceAndAuthInterceptor,
} from './core/observability.service';

export const appConfig: ApplicationConfig = {
  providers: [
    provideZonelessChangeDetection(),
    { provide: CSP_NONCE, useValue: 'fincore-m3-csp-nonce' },
    { provide: ErrorHandler, useClass: FinCoreGlobalErrorHandler },
    provideHttpClient(
      withFetch(),
      withXsrfConfiguration({
        cookieName: 'XSRF-TOKEN',
        headerName: 'X-XSRF-TOKEN',
      }),
      withInterceptors([fincoreRfc9457Interceptor, traceAndAuthInterceptor])
    ),
    provideRouter(routes, withComponentInputBinding(), withViewTransitions()),
  ],
};
