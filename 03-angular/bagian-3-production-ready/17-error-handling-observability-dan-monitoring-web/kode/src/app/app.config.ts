// File: src/app/app.config.ts
import {
  provideHttpClient,
  withFetch,
  withInterceptors,
} from '@angular/common/http';
import {
  type ApplicationConfig,
  ErrorHandler,
  provideZonelessChangeDetection,
} from '@angular/core';
import { FinCoreGlobalErrorHandler } from './core/global-error.handler';
import { tracePropagationInterceptor } from './core/trace-propagation.interceptor';

export const appConfig: ApplicationConfig = {
  providers: [
    provideZonelessChangeDetection(),
    { provide: ErrorHandler, useClass: FinCoreGlobalErrorHandler },
    provideHttpClient(
      withFetch(),
      withInterceptors([tracePropagationInterceptor])
    ),
  ],
};
