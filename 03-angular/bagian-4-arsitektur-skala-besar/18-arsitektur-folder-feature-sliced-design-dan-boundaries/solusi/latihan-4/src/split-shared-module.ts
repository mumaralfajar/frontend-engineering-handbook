// File: src/split-shared-module.ts
export type SymbolKind = 'component' | 'pipe' | 'service' | 'pure-fn';
export type TargetLib = 'shared/ui' | 'shared/util' | 'domain/data-access';

export function classifySharedSymbol(kind: SymbolKind): TargetLib {
  switch (kind) {
    case 'component':
    case 'pipe':
      return 'shared/ui';
    case 'service':
      return 'domain/data-access';
    case 'pure-fn':
      return 'shared/util';
  }
}
