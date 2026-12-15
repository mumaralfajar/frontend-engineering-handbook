// File: src/legacy-auth-audit.ts
export function auditLegacyNextAuth(source: string): string[] {
  const notes: string[] = [];
  if (source.includes('getInitialProps')) {
    notes.push('Pindahkan pemeriksaan sesi ke Server Component + DAL server-only.');
  }
  if (source.includes('middleware')) {
    notes.push('Ubah middleware.ts menjadi src/proxy.ts (export function proxy).');
  }
  return notes;
}
