// File: src/legacy-tarball-audit.ts
export function findLegacyTarballOrLinkDeps(deps: Record<string, string>): string[] {
  return Object.entries(deps)
    .filter(([, ver]) => ver.startsWith('file:') || ver.startsWith('link:'))
    .map(([name]) => name);
}
