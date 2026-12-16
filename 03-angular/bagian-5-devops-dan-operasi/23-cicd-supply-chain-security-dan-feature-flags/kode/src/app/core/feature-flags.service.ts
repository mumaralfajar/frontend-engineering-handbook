// File: src/app/core/feature-flags.service.ts
import { Injectable, signal } from '@angular/core';

export type FinCoreFlagMap = Record<string, boolean>;

@Injectable({ providedIn: 'root' })
export class FeatureFlagsService {
  private readonly flagsSignal = signal<FinCoreFlagMap>({
    'fincore.biFastBatch': false,
    'fincore.auditExport': true,
  });

  readonly flags = this.flagsSignal.asReadonly();

  isEnabled(flagKey: string): boolean {
    return this.flagsSignal()[flagKey] ?? false;
  }

  setFlag(flagKey: string, enabled: boolean): void {
    this.flagsSignal.update((current) => ({ ...current, [flagKey]: enabled }));
  }
}
