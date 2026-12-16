// File: src/apf-exports.ts
export interface ApfEntrypoint {
  readonly types?: string;
  readonly default?: string;
}

export function validateApfExports(
  exportsMap: Record<string, ApfEntrypoint>
): boolean {
  const root = exportsMap['.'];
  if (!root || !root.types || !root.default) return false;
  return root.types.endsWith('.d.ts') && root.default.endsWith('.mjs');
}
