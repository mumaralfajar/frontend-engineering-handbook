// File: test/flag-bridge.test.ts
import { describe, expect, it } from 'vitest';
import { resolveLegacyToggle } from '../src/flag-bridge.ts';

describe('Latihan 4 — Migrasi Toggle Hardcoded ke OpenFeature', () => {
  it('mengutamakan override OpenFeature di production', () => {
    const enabled = resolveLegacyToggle({
      flagKey: 'new_checkin_ui',
      context: { appEnv: 'production', tenantSlug: 'klinik-sehat' },
      openFeatureOverrides: { new_checkin_ui: true },
    });
    expect(enabled).toBe(true);
  });

  it('menjaga perilaku legacy non-production saat override belum tersedia', () => {
    const enabled = resolveLegacyToggle({
      flagKey: 'new_checkin_ui',
      context: { appEnv: 'staging', tenantSlug: 'klinik-sehat' },
      openFeatureOverrides: {},
    });
    expect(enabled).toBe(true);
  });
});
