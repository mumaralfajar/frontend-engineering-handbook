// File: src/publish-gate.ts
export function hasValidEsmExports(pkg: {
  type?: string;
  sideEffects?: boolean;
  exports?: Record<string, { types?: string; import?: string }>;
}): boolean {
  const root = pkg.exports?.['.'];
  return (
    pkg.type === 'module' &&
    pkg.sideEffects === false &&
    typeof root?.types === 'string' &&
    typeof root?.import === 'string'
  );
}
