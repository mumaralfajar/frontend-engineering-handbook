// File: src/biome-audit.ts
export interface BiomeConfigShape {
  readonly $schema?: string;
  readonly files?: {
    readonly includes?: readonly string[];
  };
  readonly formatter?: {
    readonly enabled?: boolean;
    readonly indentStyle?: string;
    readonly indentWidth?: number;
  };
  readonly linter?: {
    readonly enabled?: boolean;
    readonly rules?: {
      readonly preset?: string;
      readonly recommended?: boolean;
    };
  };
}

export interface BiomeAuditReport {
  readonly ok: boolean;
  readonly issues: readonly string[];
}

export function auditBiomeConfig(config: Readonly<BiomeConfigShape>): BiomeAuditReport {
  const issues: string[] = [];

  if (!config.$schema?.includes('biomejs.dev/schemas/2.')) {
    issues.push('Gunakan skema Biome 2.x ($schema).');
  }
  const includes = config.files?.includes ?? [];
  const hasExcludeNodeModules = includes.some(
    (pattern) => pattern.includes('node_modules') && pattern.startsWith('!'),
  );
  const hasExcludeDist = includes.some(
    (pattern) => pattern.includes('dist') && pattern.startsWith('!'),
  );
  if (!hasExcludeNodeModules || !hasExcludeDist) {
    issues.push('Klausa files.includes wajib mengecualikan node_modules dan dist.');
  }
  if (config.formatter?.enabled !== true || config.formatter?.indentStyle !== 'space') {
    issues.push('Formatter wajib aktif dengan indentStyle "space".');
  }
  const hasRecommended =
    config.linter?.rules?.preset === 'recommended' || config.linter?.rules?.recommended === true;
  if (config.linter?.enabled !== true || !hasRecommended) {
    issues.push('Linter wajib aktif dengan aturan preset "recommended".');
  }

  return {
    ok: issues.length === 0,
    issues,
  };
}
