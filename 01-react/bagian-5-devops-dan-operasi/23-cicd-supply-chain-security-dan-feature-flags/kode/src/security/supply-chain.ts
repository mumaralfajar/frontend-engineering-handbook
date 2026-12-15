// File: src/security/supply-chain.ts
export type Severity = 'low' | 'moderate' | 'high' | 'critical';

export interface AdvisoryItem {
  readonly id: string;
  readonly pkg: string;
  readonly severity: Severity;
  readonly fixedIn: string | null;
}

export interface SbomComponent {
  readonly name: string;
  readonly version: string;
  readonly license: string;
  readonly purl: string;
}

export interface SupplyChainReport {
  readonly passed: boolean;
  readonly blockers: readonly string[];
  readonly totalComponents: number;
}

export function evaluateSupplyChainGate(params: {
  frozenLockfileUsed: boolean;
  advisories: readonly AdvisoryItem[];
  sbom: readonly SbomComponent[];
}): SupplyChainReport {
  const blockers: string[] = [];

  if (!params.frozenLockfileUsed) {
    blockers.push('CI wajib memakai pnpm install --frozen-lockfile agar graph dependency deterministik.');
  }

  for (const adv of params.advisories) {
    if (adv.severity === 'high' || adv.severity === 'critical') {
      blockers.push(`Kerentanan ${adv.severity.toUpperCase()} pada ${adv.pkg} (${adv.id}).`);
    }
  }

  if (params.sbom.length === 0) {
    blockers.push('Snapshot SBOM kosong; pipeline wajib mengekspor daftar lisensi dan versi.');
  }

  return {
    passed: blockers.length === 0,
    blockers,
    totalComponents: params.sbom.length,
  };
}
