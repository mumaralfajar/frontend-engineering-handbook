// File: src/app/app.config.ts
import { registerLocaleData } from '@angular/common';
import {
  provideHttpClient,
  withFetch,
  withInterceptors,
  withXsrfConfiguration,
} from '@angular/common/http';
import localeId from '@angular/common/locales/id';
import {
  type ApplicationConfig,
  CSP_NONCE,
  ErrorHandler,
  inject,
  isDevMode,
  LOCALE_ID,
  provideAppInitializer,
  provideZonelessChangeDetection,
} from '@angular/core';
import {
  provideRouter,
  withComponentInputBinding,
  withViewTransitions,
} from '@angular/router';
import { provideServiceWorker } from '@angular/service-worker';
import { routes } from './app.routes';
import { fincoreRfc9457Interceptor } from './core/fincore-http.interceptor';
import {
  FinCoreGlobalErrorHandler,
  traceAndAuthInterceptor,
} from './core/observability.service';
import { RuntimeConfigService } from './core/runtime-config.service';

registerLocaleData(localeId);

export const appConfig: ApplicationConfig = {
  providers: [
    provideZonelessChangeDetection(),
    { provide: LOCALE_ID, useValue: 'id-ID' },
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
    provideAppInitializer(() => inject(RuntimeConfigService).loadConfig()),
    provideServiceWorker('ngsw-worker.js', {
      enabled: !isDevMode(),
      registrationStrategy: 'registerWhenStable:30000',
    }),
  ],
};
