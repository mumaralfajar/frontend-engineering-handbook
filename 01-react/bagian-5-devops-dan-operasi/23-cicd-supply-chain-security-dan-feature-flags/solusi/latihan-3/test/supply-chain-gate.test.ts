// File: test/supply-chain-gate.test.ts
import { describe, expect, it } from 'vitest';
import { auditSupplyChainPolicy } from '../src/supply-chain-gate.ts';

describe('Latihan 3 — Audit Supply Chain & SBOM License Gate', () => {
  it('lolos bila frozen lockfile aktif, 0 CVE high/critical, dan lisensi aman', () => {
    const res = auditSupplyChainPolicy({
      hasFrozenLockfile: true,
      highOrCriticalCveCount: 0,
      packages: [{ name: 'react', license: 'MIT' }],
    });
    expect(res.ok).toBe(true);
  });

  it('menolak lisensi copyleft ketat dan CVE high/critical', () => {
    const res = auditSupplyChainPolicy({
      hasFrozenLockfile: false,
      highOrCriticalCveCount: 2,
      packages: [{ name: 'strict-lib', license: 'AGPL-3.0' }],
    });
    expect(res.ok).toBe(false);
    expect(res.reasons.length).toBe(3);
  });
});
