// File: src/pricing-engine.ts
export type Tier = 'regular' | 'vip' | 'promo';

const CALCULATORS: Record<Tier, (baseRupiah: number) => number> = {
  regular: (base) => base,
  vip: (base) => base - Math.round((base * 20) / 100),
  promo: (base) => Math.max(0, base - 30000),
};

export function createPricingEngine() {
  return {
    compute(tier: Tier, baseRupiah: number): number {
      if (!Number.isInteger(baseRupiah) || baseRupiah < 0) {
        throw new Error('Tarif wajib integer IDR >= 0.');
      }
      return CALCULATORS[tier](baseRupiah);
    },
  };
}
