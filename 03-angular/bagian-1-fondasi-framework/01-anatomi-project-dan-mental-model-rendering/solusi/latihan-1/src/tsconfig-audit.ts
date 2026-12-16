// File: src/tsconfig-audit.ts

export interface AngularTsConfig {
  compilerOptions?: { strict?: boolean };
  angularCompilerOptions?: { strictTemplates?: boolean };
}

export function auditTsConfigStrictness(cfg: AngularTsConfig): boolean {
  return (
    cfg.compilerOptions?.strict === true &&
    cfg.angularCompilerOptions?.strictTemplates === true
  );
}
