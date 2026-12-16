// File: src/app/core/feature-flag.guard.ts
import { inject } from '@angular/core';
import type { CanMatchFn } from '@angular/router';
import { type FinCoreFeatureFlag, FeatureFlagsService } from './feature-flags.service';

export function featureFlagCanMatch(flag: FinCoreFeatureFlag): CanMatchFn {
  return () => inject(FeatureFlagsService).isEnabled(flag);
}
