// File: src/zone-config-check.ts
export interface ZoneManifest {
  readonly name: string;
  readonly isPrimary: boolean;
  readonly assetPrefix?: string;
}

export function findZonesMissingAssetPrefix(zones: readonly ZoneManifest[]): string[] {
  return zones
    .filter((z) => !z.isPrimary && (!z.assetPrefix || !z.assetPrefix.startsWith('/')))
    .map((z) => z.name);
}
