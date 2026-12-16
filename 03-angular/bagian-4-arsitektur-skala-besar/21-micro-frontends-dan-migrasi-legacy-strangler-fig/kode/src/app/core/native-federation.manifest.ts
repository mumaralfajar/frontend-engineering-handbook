// File: src/app/core/native-federation.manifest.ts
export type FederationManifest = Record<string, string>;

export const FINCORE_FEDERATION_MANIFEST: FederationManifest = {
  'fincore-cif-remote': 'https://cdn.fincore.internal/mfe/cif/remoteEntry.json',
  'fincore-report-remote':
    'https://cdn.fincore.internal/mfe/report/remoteEntry.json',
};

export function resolveFederationEntry(
  manifest: FederationManifest,
  remoteName: string
): string {
  const entry = manifest[remoteName];
  if (!entry) {
    throw new Error(`Remote Native Federation "${remoteName}" tidak terdaftar.`);
  }
  return entry;
}
