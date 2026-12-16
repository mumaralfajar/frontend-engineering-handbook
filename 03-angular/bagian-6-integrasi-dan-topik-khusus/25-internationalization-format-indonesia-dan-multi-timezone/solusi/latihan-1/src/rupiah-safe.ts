// File: src/rupiah-safe.ts
export function formatRupiahSafe(amount: number): string {
  if (!Number.isSafeInteger(amount) || amount < 0) {
    throw new Error('BR-02: Nominal harus integer non-negatif.');
  }
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function parseRupiahInteger(raw: string): number {
  const trimmed = raw.trim();
  if (trimmed.startsWith('-')) {
    throw new Error('BR-02: Nominal tidak boleh negatif.');
  }
  const digits = trimmed.replace(/\D/g, '');
  return digits ? Number.parseInt(digits, 10) : 0;
}
