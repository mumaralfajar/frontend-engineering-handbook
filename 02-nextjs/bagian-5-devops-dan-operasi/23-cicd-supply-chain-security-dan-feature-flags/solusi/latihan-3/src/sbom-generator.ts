// File: src/sbom-generator.ts

export function generateSbomInventory(deps: Record<string, string>) {
  return Object.entries(deps)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([name, version]) => {
      if (version === 'latest' || version === '*') {
        throw new Error(`Unpinned dependency detected: ${name}@${version}`);
      }
      return { name, version };
    });
}
