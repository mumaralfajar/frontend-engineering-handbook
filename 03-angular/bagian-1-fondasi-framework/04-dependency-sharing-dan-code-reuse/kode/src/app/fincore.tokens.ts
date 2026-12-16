// File: src/app/fincore.tokens.ts
import { Injectable, InjectionToken, signal } from '@angular/core';

export interface FinCoreConfig {
  portalDomain: string;
  maskPiiByDefault: boolean;
}

export const FINCORE_CONFIG = new InjectionToken<FinCoreConfig>('FINCORE_CONFIG', {
  providedIn: 'root',
  factory: () => ({
    portalDomain: 'fincore.test',
    maskPiiByDefault: true,
  }),
});

export const OPTIONAL_AUDIT_PREFIX = new InjectionToken<string>('OPTIONAL_AUDIT_PREFIX');

@Injectable({ providedIn: 'root' })
export class AuditLogService {
  readonly entries = signal<string[]>([]);

  record(event: string): void {
    this.entries.update((list) => [...list, event]);
  }
}
