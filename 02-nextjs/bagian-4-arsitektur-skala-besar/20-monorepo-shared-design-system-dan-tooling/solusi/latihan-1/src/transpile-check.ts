// File: src/transpile-check.ts
export function findMissingTranspilePackages(
  deps: readonly string[],
  transpilePackages: readonly string[],
): readonly string[] {
  const internal = deps.filter((d) => d.startsWith('@nusamarket/'));
  const configured = new Set(transpilePackages);
  return internal.filter((pkg) => !configured.has(pkg));
}
