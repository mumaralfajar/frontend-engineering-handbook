// File: src/app/app.config.ts
import { registerLocaleData } from '@angular/common';
import localeId from '@angular/common/locales/id';
import {
  type ApplicationConfig,
  LOCALE_ID,
  provideZonelessChangeDetection,
} from '@angular/core';

registerLocaleData(localeId);

export const appConfig: ApplicationConfig = {
  providers: [
    provideZonelessChangeDetection(),
    { provide: LOCALE_ID, useValue: 'id-ID' },
  ],
};
