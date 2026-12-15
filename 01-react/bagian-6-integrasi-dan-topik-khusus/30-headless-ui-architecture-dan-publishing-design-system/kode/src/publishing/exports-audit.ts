// File: src/publishing/exports-audit.ts
export interface PublishPackageJson {
  readonly name?: string;
  readonly type?: string;
  readonly sideEffects?: boolean;
  readonly exports?: Record<string, { readonly types?: string; readonly import?: string }>;
  readonly peerDependencies?: Record<string, string>;
}

export function validateDesignSystemPackageJson(pkg: PublishPackageJson): readonly string[] {
  const issues: string[] = [];

  if (pkg.type !== 'module') {
    issues.push('Paket design system wajib memakai "type": "module" (ESM).');
  }
  if (pkg.sideEffects !== false) {
    issues.push('Tetapkan "sideEffects": false agar tree-shaking bundler optimal.');
  }
  const rootExport = pkg.exports?.['.'];
  if (!rootExport?.types || !rootExport?.import) {
    issues.push('Field exports["."] wajib mendefinisikan "types" dan "import".');
  }
  if (!pkg.peerDependencies?.react) {
    issues.push('react wajib dideklarasikan sebagai peerDependencies agar tidak terduplikasi.');
  }

  return issues;
}
