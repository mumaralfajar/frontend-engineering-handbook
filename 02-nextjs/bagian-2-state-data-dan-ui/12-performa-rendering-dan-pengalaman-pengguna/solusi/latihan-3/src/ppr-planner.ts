// File: src/ppr-planner.ts
export type PprZone = 'cached-shell' | 'suspense-hole';

export function classifyPprSection(
  section: 'hero-banner' | 'nav-header' | 'live-stock' | 'user-cart-count',
): PprZone {
  return section === 'hero-banner' || section === 'nav-header' ? 'cached-shell' : 'suspense-hole';
}
