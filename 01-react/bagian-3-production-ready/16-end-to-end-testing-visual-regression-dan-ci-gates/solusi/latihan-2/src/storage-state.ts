// File: src/storage-state.ts
export function buildAuthStorageState({
  origin,
  tenantSlug,
  role,
}: {
  origin: string;
  tenantSlug: string;
  role: 'OWNER' | 'ADMIN' | 'STAFF';
}) {
  if (!origin.startsWith('http://') && !origin.startsWith('https://')) {
    throw new Error('Origin wajib berawalan http:// atau https://.');
  }
  return {
    cookies: [],
    origins: [
      {
        origin,
        localStorage: [{ name: 'e2e_tenant', value: `${tenantSlug}:${role}` }],
      },
    ],
  };
}
