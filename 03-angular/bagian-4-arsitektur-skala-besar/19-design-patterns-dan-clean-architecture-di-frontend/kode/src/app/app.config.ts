// File: src/app/app.config.ts
import {
  type ApplicationConfig,
  provideZonelessChangeDetection,
} from '@angular/core';
import {
  BiFastFeeStrategy,
  RtgsFeeStrategy,
  SknFeeStrategy,
  TRANSFER_FEE_STRATEGIES,
} from './domain/transfer-fee.strategy';

export const appConfig: ApplicationConfig = {
  providers: [
    provideZonelessChangeDetection(),
    {
      provide: TRANSFER_FEE_STRATEGIES,
      useClass: BiFastFeeStrategy,
      multi: true,
    },
    {
      provide: TRANSFER_FEE_STRATEGIES,
      useClass: RtgsFeeStrategy,
      multi: true,
    },
    {
      provide: TRANSFER_FEE_STRATEGIES,
      useClass: SknFeeStrategy,
      multi: true,
    },
  ],
};
