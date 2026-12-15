// File: src/supply-chain-gate.ts
export interface PackageLicenseEntry {
  readonly name: string;
  readonly license: string;
}

const DISALLOWED_LICENSES = new Set(['GPL-3.0', 'AGPL-3.0']);

export function auditSupplyChainPolicy(params: {
  hasFrozenLockfile: boolean;
  highOrCriticalCveCount: number;
  packages: readonly PackageLicenseEntry[];
}): { readonly ok: boolean; readonly reasons: readonly string[] } {
  const reasons: string[] = [];

  if (!params.hasFrozenLockfile) {
    reasons.push('Install wajib menggunakan --frozen-lockfile.');
  }
  if (params.highOrCriticalCveCount > 0) {
    reasons.push(`Terdapat ${params.highOrCriticalCveCount} CVE high/critical yang belum dipatch.`);
  }
  for (const pkg of params.packages) {
    if (DISALLOWED_LICENSES.has(pkg.license)) {
      reasons.push(`Lisensi ${pkg.license} pada ${pkg.name} memerlukan persetujuan legal.`);
    }
  }

  return { ok: reasons.length === 0, reasons };
}
