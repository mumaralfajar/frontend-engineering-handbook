// File: src/app/core/global-error.handler.ts
import { type ErrorHandler, Injectable, inject } from '@angular/core';
import { TelemetryService } from './telemetry.service';

@Injectable()
export class FinCoreGlobalErrorHandler implements ErrorHandler {
  private readonly telemetry = inject(TelemetryService);

  handleError(error: unknown): void {
    this.telemetry.captureError(error);
  }
}
