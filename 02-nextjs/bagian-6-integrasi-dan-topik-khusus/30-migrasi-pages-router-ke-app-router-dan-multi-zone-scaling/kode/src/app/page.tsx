// File: src/app/page.tsx
import { computeCdnCacheHitRatio } from '@/lib/migration-planner';

export default function HomePage() {
  const hitRatio = computeCdnCacheHitRatio(940, 60);
  return (
    <main>
      <h1>NusaMarket Migrasi Pages → App Router &amp; Multi-Zones</h1>
      <p>CDN Cache Hit Ratio: {hitRatio}%</p>
    </main>
  );
}
