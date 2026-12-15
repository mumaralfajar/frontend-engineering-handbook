// File: test/public-env-guard.test.ts
import { describe, expect, it } from 'vitest';
import { assertNoSensitivePublicVars } from '../src/public-env-guard';

describe('Latihan 3 — Detektor Kebocoran Build-Time', () => {
  it('mengizinkan variabel publik non-sensitif', () => {
    expect(() =>
      assertNoSensitivePublicVars({
        NEXT_PUBLIC_SITE_NAME: 'NusaMarket',
        PAYMENT_SECRET_KEY: 'hanya-server',
      })
    ).not.toThrow();
  });

  it('menolak kunci rahasia yang memakai awalan NEXT_PUBLIC_*', () => {
    expect(() =>
      assertNoSensitivePublicVars({
        NEXT_PUBLIC_STRIPE_SECRET_KEY: 'sk_live_xxx',
      })
    ).toThrow(/NEXT_PUBLIC_STRIPE_SECRET_KEY/);
  });
});
