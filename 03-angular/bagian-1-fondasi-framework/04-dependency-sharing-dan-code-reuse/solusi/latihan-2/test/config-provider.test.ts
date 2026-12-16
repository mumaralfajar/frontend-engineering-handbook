// File: test/config-provider.test.ts
import { describe, expect, it } from 'vitest';
import { PORTAL_OPTIONS, provideFinCoreConfig } from '../src/config-provider';

describe('Latihan 2 — Provider Factory InjectionToken', () => {
  it('mengembalikan ValueProvider bertipe untuk PORTAL_OPTIONS', () => {
    const provider = provideFinCoreConfig({ domain: 'fincore.test' }) as {
      provide: unknown;
      useValue: { domain: string };
    };
    expect(provider.provide).toBe(PORTAL_OPTIONS);
    expect(provider.useValue.domain).toBe('fincore.test');
  });
});
