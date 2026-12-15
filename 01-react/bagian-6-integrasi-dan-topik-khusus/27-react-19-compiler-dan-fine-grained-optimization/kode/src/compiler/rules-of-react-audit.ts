// File: src/compiler/rules-of-react-audit.ts
export interface BailoutFinding {
  readonly rule: 'IMPURE_RENDER' | 'MUTATE_PROP_OR_STATE' | 'REF_DURING_RENDER' | 'CONDITIONAL_HOOK';
  readonly message: string;
}

export interface CompilerAuditResult {
  readonly compilable: boolean;
  readonly findings: readonly BailoutFinding[];
}

export function auditReactCompilerReadiness(source: string): CompilerAuditResult {
  const findings: BailoutFinding[] = [];

  if (/\b(?:Math\.random|Date\.now)\s*\(/.test(source)) {
    findings.push({
      rule: 'IMPURE_RENDER',
      message: 'Hindari Math.random() atau Date.now() langsung di tubuh render; pindahkan ke event/effect.',
    });
  }

  if (/\bprops\.[a-zA-Z0-9_]+\.(?:push|sort|reverse|splice)\s*\(/.test(source)) {
    findings.push({
      rule: 'MUTATE_PROP_OR_STATE',
      message: 'Mutasi langsung pada array props memicu bailout React Compiler; salin dulu dengan [...arr].',
    });
  }

  if (/return\s+[\s\S]*\bref\.current\b|\b[a-zA-Z0-9_]+Ref\.current\b/.test(source) && !/useEffect|useCallback|function handle/.test(source)) {
    findings.push({
      rule: 'REF_DURING_RENDER',
      message: 'Membaca atau menulis ref.current saat render melanggar Rules of React.',
    });
  }

  if (/if\s*\([^)]+\)\s*\{[^}]*\buse(?:State|Effect|Memo|Callback|Ref)\s*\(/.test(source)) {
    findings.push({
      rule: 'CONDITIONAL_HOOK',
      message: 'Hook tidak boleh dipanggil di dalam blok kondisional if.',
    });
  }

  return {
    compilable: findings.length === 0,
    findings,
  };
}
