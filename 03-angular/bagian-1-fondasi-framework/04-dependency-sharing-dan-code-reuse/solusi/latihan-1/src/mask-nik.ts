// File: src/mask-nik.ts

export function maskNik(nik: string): string {
  const clean = nik.trim();
  if (clean.length < 8) return clean;
  return `${clean.slice(0, 4)}${'*'.repeat(clean.length - 8)}${clean.slice(-4)}`;
}
