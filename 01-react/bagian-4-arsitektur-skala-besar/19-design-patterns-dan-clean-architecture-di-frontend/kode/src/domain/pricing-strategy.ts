// File: src/domain/pricing-strategy.ts
export type PricingTier = 'regular' | 'member' | 'happy-hour';

export interface PricingStrategy {
  readonly id: PricingTier;
  readonly label: string;
  calculateTotalRupiah: (baseRupiah: number) => number;
}

const STRATEGIES: Record<PricingTier, PricingStrategy> = {
  regular: {
    id: 'regular',
    label: 'Tarif Reguler',
    calculateTotalRupiah: (base) => base,
  },
  member: {
    id: 'member',
    label: 'Diskon Member 15%',
    calculateTotalRupiah: (base) => base - Math.round((base * 15) / 100),
  },
  'happy-hour': {
    id: 'happy-hour',
    label: 'Happy Hour -Rp 25.000',
    calculateTotalRupiah: (base) => Math.max(0, base - 25000),
  },
};

export function getPricingStrategy(tier: PricingTier): PricingStrategy {
  return STRATEGIES[tier];
}

export function formatRupiah(amountRupiah: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amountRupiah);
}
