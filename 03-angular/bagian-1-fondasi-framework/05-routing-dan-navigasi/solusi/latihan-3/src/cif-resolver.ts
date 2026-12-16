// File: src/cif-resolver.ts

export function resolveCifSummary(cif: string): { cif: string; tier: 'PRIORITAS' | 'REGULER' } {
  if (!/^CIF-\d{4,}$/.test(cif)) {
    throw new Error(`Format CIF tidak valid: ${cif}`);
  }
  return {
    cif,
    tier: cif.endsWith('1') ? 'PRIORITAS' : 'REGULER',
  };
}
