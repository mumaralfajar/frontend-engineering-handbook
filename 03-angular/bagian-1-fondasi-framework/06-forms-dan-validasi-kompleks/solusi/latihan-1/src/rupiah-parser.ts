// File: src/rupiah-parser.ts

export function parseRupiahInteger(raw: string): number {
  const digits = raw.replace(/\D/g, '');
  return digits ? Number.parseInt(digits, 10) : 0;
}

export function formatRupiahDisplay(amount: number): string {
  return new Intl.NumberFormat('id-ID').format(Math.trunc(amount));
}
