// File: src/app/app.config.ts
import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import {
  type ApplicationConfig,
  provideZonelessChangeDetection,
} from '@angular/core';
import {
  fincoreCorrelationInterceptor,
  rfc9457ErrorInterceptor,
} from './core/fincore-http.interceptors';

export const appConfig: ApplicationConfig = {
  providers: [
    provideZonelessChangeDetection(),
    provideHttpClient(
      withFetch(),
      withInterceptors([fincoreCorrelationInterceptor, rfc9457ErrorInterceptor])
    ),
  ],
};
