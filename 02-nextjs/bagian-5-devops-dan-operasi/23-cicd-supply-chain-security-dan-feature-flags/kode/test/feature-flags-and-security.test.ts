// File: test/feature-flags-and-security.test.ts
import { describe, expect, it } from 'vitest';
import {
  CHECKOUT_V2_FLAG,
  deterministicBucket,
  evaluateBooleanFlag,
} from '../src/lib/feature-flags';
import {
  buildMinimalSbom,
  checkRouteBundleBudget,
  scanBundleTextForSecrets,
} from '../src/lib/supply-chain-audit';

describe('Modul 23 — Feature Flags & Supply Chain Security', () => {
  it('mengevaluasi OpenFeature flag secara deterministik dan mendukung tenant allowlist', () => {
    const first = evaluateBooleanFlag(CHECKOUT_V2_FLAG, {
      targetingKey: 'user-882',
    });
    const second = evaluateBooleanFlag(CHECKOUT_V2_FLAG, {
      targetingKey: 'user-882',
    });
    expect(first).toBe(second);
    expect(deterministicBucket('nusamarket.checkout-v2:user-882')).toBeGreaterThanOrEqual(0);
    expect(deterministicBucket('nusamarket.checkout-v2:user-882')).toBeLessThan(100);

    expect(
      evaluateBooleanFlag(CHECKOUT_V2_FLAG, {
        targetingKey: 'user-biasa',
        tenantId: 'tenant-beta',
      })
    ).toBe(true);
  });

  it('mendeteksi kebocoran secret pada teks bundel klien', () => {
    expect(
      scanBundleTextForSecrets('console.log("nusamarket")')
    ).toEqual([]);
    expect(
      scanBundleTextForSecrets('const k = "sk_live_1234567890abcdef";')
    ).toEqual(['Stripe Live Secret']);
  });

  it('menghasilkan SBOM minimal dan menolak versi unpinned (latest/*)', () => {
    const sbom = buildMinimalSbom({
      next: '16.5.1',
      react: '19.3.1',
    });
    expect(sbom.bomFormat).toBe('CycloneDX-minimal');
    expect(sbom.components).toHaveLength(2);
    expect(sbom.components[0]?.purl).toBe('pkg:npm/next@16.5.1');

    expect(() => buildMinimalSbom({ evil: 'latest' })).toThrow(/tersemat/);
  });

  it('memvalidasi route bundle budget', () => {
    const violations = checkRouteBundleBudget(
      [
        { route: '/', totalKb: 120 },
        { route: '/checkout', totalKb: 215 },
      ],
      180
    );
    expect(violations).toEqual(['/checkout (215 KB > 180 KB)']);
  });
});
