// File: src/utils-splitter.ts
export function classifyLegacyUtilSymbol(
  uses: 'cookies-or-db' | 'pure-domain' | 'window-dom',
): 'src/server/dal' | 'src/entities' | 'src/features' {
  switch (uses) {
    case 'cookies-or-db':
      return 'src/server/dal';
    case 'pure-domain':
      return 'src/entities';
    case 'window-dom':
      return 'src/features';
  }
}
