// File: src/config-provider.ts
import { InjectionToken, type Provider } from '@angular/core';

export interface FinCorePortalOptions {
  domain: string;
}

export const PORTAL_OPTIONS = new InjectionToken<FinCorePortalOptions>('PORTAL_OPTIONS');

export function provideFinCoreConfig(options: FinCorePortalOptions): Provider {
  return { provide: PORTAL_OPTIONS, useValue: options };
}
