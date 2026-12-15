// File: src/migration/legacy-scanner.ts
export type LegacyPatternId =
  | 'CRA_REACT_APP_ENV'
  | 'REACTDOM_RENDER'
  | 'FORWARD_REF'
  | 'FUNCTION_DEFAULT_PROPS'
  | 'PROP_TYPES'
  | 'ENZYME_SHALLOW';

export interface MigrationTask {
  readonly pattern: LegacyPatternId;
  readonly priority: 'P0-BLOCKER' | 'P1-CODEMOD' | 'P2-INCREMENTAL';
  readonly recommendation: string;
}

const RULES: readonly {
  pattern: LegacyPatternId;
  regex: RegExp;
  priority: MigrationTask['priority'];
  recommendation: string;
}[] = [
  {
    pattern: 'REACTDOM_RENDER',
    regex: /\bReactDOM\.render\s*\(/,
    priority: 'P0-BLOCKER',
    recommendation: 'Ganti ReactDOM.render dengan createRoot(container).render(<App />).',
  },
  {
    pattern: 'CRA_REACT_APP_ENV',
    regex: /\bprocess\.env\.REACT_APP_/,
    priority: 'P0-BLOCKER',
    recommendation: 'Migrasikan ke runtime config window.__ENV__ atau Vite env.',
  },
  {
    pattern: 'FUNCTION_DEFAULT_PROPS',
    regex: /\.\s*defaultProps\s*=/,
    priority: 'P1-CODEMOD',
    recommendation: 'Pindahkan defaultProps function component ke parameter default ES6.',
  },
  {
    pattern: 'PROP_TYPES',
    regex: /\bPropTypes\b/,
    priority: 'P1-CODEMOD',
    recommendation: 'Hapus PropTypes dan andalkan TypeScript strict mode.',
  },
  {
    pattern: 'FORWARD_REF',
    regex: /\bforwardRef\s*[<(]/,
    priority: 'P2-INCREMENTAL',
    recommendation: 'Sederhanakan forwardRef menjadi prop ref langsung di React 19.',
  },
  {
    pattern: 'ENZYME_SHALLOW',
    regex: /\bshallow\s*\(/,
    priority: 'P2-INCREMENTAL',
    recommendation: 'Tulis ulang tes Enzyme shallow menjadi Testing Library berbasis perilaku pengguna.',
  },
];

export function scanLegacyReactCode(source: string): readonly MigrationTask[] {
  return RULES.filter((rule) => rule.regex.test(source)).map((rule) => ({
    pattern: rule.pattern,
    priority: rule.priority,
    recommendation: rule.recommendation,
  }));
}
