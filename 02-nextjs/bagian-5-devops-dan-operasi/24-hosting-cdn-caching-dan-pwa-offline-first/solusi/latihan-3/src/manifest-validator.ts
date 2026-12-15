// File: src/manifest-validator.ts

export interface ManifestInput {
  name?: string;
  start_url?: string;
  display?: string;
  icons?: Array<{ src: string; sizes?: string }>;
}

export function validateWebManifest(manifest: ManifestInput): string[] {
  const errors: string[] = [];
  if (!manifest.name?.trim()) errors.push('name wajib diisi.');
  if (!manifest.start_url?.startsWith('/')) errors.push('start_url harus diawali /.');
  if (manifest.display !== 'standalone') errors.push('display harus standalone.');

  const hasValidIcon = (manifest.icons ?? []).some(
    (icon) => icon.sizes === '192x192' || icon.sizes === '512x512'
  );
  if (!hasValidIcon) {
    errors.push('Minimal satu ikon 192x192 atau 512x512 wajib ada.');
  }
  return errors;
}
