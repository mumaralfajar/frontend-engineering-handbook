// File: src/app/page.tsx
import { Suspense } from 'react';
import { DynamicFlashPrice } from '../components/dynamic-flash-price';
import { HeroBanner } from '../components/hero-banner';

async function CachedHeroShell() {
  'use cache';
  return (
    <>
      <h1>NusaMarket · Performa Rendering & PPR (M12)</h1>
      <HeroBanner />
    </>
  );
}

export default function HomePage() {
  return (
    <main>
      <CachedHeroShell />
      <Suspense fallback={<p>Memuat harga promo real-time...</p>}>
        <DynamicFlashPrice />
      </Suspense>
    </main>
  );
}
