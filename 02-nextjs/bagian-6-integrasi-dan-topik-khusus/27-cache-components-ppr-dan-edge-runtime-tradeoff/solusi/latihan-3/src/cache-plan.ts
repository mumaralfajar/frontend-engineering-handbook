// File: src/cache-plan.ts

export function buildCacheTagPlan(domain: 'catalog' | 'editorial' | 'promo') {
  if (domain === 'promo') {
    return { life: 'seconds' as const, tags: ['nusamarket-promo'] };
  }
  if (domain === 'editorial') {
    return { life: 'hours' as const, tags: ['nusamarket-editorial'] };
  }
  return { life: 'minutes' as const, tags: ['nusamarket-catalog'] };
}
