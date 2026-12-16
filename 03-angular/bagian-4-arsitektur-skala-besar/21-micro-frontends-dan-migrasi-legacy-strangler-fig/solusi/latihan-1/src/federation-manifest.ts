// File: src/federation-manifest.ts
export function resolveFederationRemote(
  manifest: Record<string, string>,
  remoteName: string
): string | null {
  const url = manifest[remoteName];
  if (!url || !url.startsWith('https://')) return null;
  return url;
}
