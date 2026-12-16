// File: src/app/core/telemetry.service.ts
import { Injectable, signal } from '@angular/core';

export interface TelemetryLogEntry {
  readonly correlationId: string;
  readonly traceparent: string;
  readonly redactedMessage: string;
}

function randomHex(byteLength: number): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function createW3cTraceparent(): string {
  return `00-${randomHex(16)}-${randomHex(8)}-01`;
}

export function redactNikBr04(text: string): string {
  return text.replace(/\b(\d{4})\d{8}(\d{4})\b/g, '$1********$2');
}

@Injectable({ providedIn: 'root' })
export class TelemetryService {
  private readonly logsSignal = signal<readonly TelemetryLogEntry[]>([]);
  readonly logs = this.logsSignal.asReadonly();

  createCorrelationHeaders(): {
    readonly traceparent: string;
    readonly correlationId: string;
  } {
    return {
      traceparent: createW3cTraceparent(),
      correlationId: `fc-${randomHex(6)}`,
    };
  }

  captureError(error: unknown): void {
    const raw =
      error instanceof Error ? error.message : String(error ?? 'Unknown error');
    const headers = this.createCorrelationHeaders();
    this.logsSignal.update((list) => [
      ...list,
      {
        correlationId: headers.correlationId,
        traceparent: headers.traceparent,
        redactedMessage: redactNikBr04(raw),
      },
    ]);
  }
}
