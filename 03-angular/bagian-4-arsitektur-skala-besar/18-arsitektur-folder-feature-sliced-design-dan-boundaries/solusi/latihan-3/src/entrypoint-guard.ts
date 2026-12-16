// File: src/entrypoint-guard.ts
export function isPublicEntrypointImport(specifier: string): boolean {
  if (specifier.includes('/internal/') || specifier.includes('../../../')) {
    return false;
  }
  return specifier.startsWith('@fincore/') || specifier.startsWith('./');
}
