// File: src/app/core/feature-flag.guard.ts
import { inject } from '@angular/core';
import type { CanMatchFn } from '@angular/router';
import { FeatureFlagsService } from './feature-flags.service';

export function featureFlagCanMatch(flagKey: string): CanMatchFn {
  return () => inject(FeatureFlagsService).isEnabled(flagKey);
}
