// File: src/app/core/feature-flags.service.ts
import { Injectable, computed, inject } from '@angular/core';
import { RuntimeConfigService } from './runtime-config.service';

export type FinCoreFeatureFlag = 'offlineOutbox' | 'pwaCache';

@Injectable({ providedIn: 'root' })
export class FeatureFlagsService {
  private readonly runtimeConfig = inject(RuntimeConfigService);
  readonly flags = computed(() => this.runtimeConfig.config().featureFlags);

  isEnabled(flag: FinCoreFeatureFlag): boolean {
    return this.flags()[flag] ?? false;
  }
}
