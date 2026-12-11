// File: src/manifest-audit.ts
export interface PackageManifest {
  readonly name?: string;
  readonly type?: string;
  readonly dependencies?: Readonly<Record<string, string>>;
  readonly devDependencies?: Readonly<Record<string, string>>;
}

export interface ManifestAuditResult {
  readonly ok: boolean;
  readonly phantomDependencies: readonly string[];
  readonly misplacedDevTools: readonly string[];
  readonly warnings: readonly string[];
}

const BUILD_ONLY_PACKAGES = new Set(['vite', 'typescript', 'vitest', '@biomejs/biome', 'eslint']);

export function extractPackageName(specifier: string): string | null {
  const cleaned = specifier.trim();
  if (
    cleaned.length === 0 ||
    cleaned.startsWith('.') ||
    cleaned.startsWith('/') ||
    cleaned.startsWith('#') ||
    cleaned.startsWith('node:')
  ) {
    return null;
  }
  if (cleaned.startsWith('@')) {
    const parts = cleaned.split('/');
    return parts.length >= 2 && parts[0] && parts[1] ? `${parts[0]}/${parts[1]}` : cleaned;
  }
  const first = cleaned.split('/')[0];
  return first ?? cleaned;
}

export function auditPackageManifest(
  manifest: Readonly<PackageManifest>,
  importedSpecifiers: readonly string[],
): ManifestAuditResult {
  const prodDeps = manifest.dependencies ?? {};
  const devDeps = manifest.devDependencies ?? {};
  const declared = new Set([...Object.keys(prodDeps), ...Object.keys(devDeps)]);

  const phantomSet = new Set<string>();
  for (const spec of importedSpecifiers) {
    const pkg = extractPackageName(spec);
    if (pkg !== null && !declared.has(pkg)) {
      phantomSet.add(pkg);
    }
  }

  const misplacedDevTools = Object.keys(prodDeps).filter((dep) => BUILD_ONLY_PACKAGES.has(dep));
  const warnings: string[] = [];
  if (manifest.type !== 'module') {
    warnings.push('Tambahkan "type": "module" agar ESM aktif secara konsisten.');
  }

  const phantomDependencies = [...phantomSet];
  return {
    ok: phantomDependencies.length === 0 && misplacedDevTools.length === 0 && warnings.length === 0,
    phantomDependencies,
    misplacedDevTools,
    warnings,
  };
}
