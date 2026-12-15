// File: src/components/hero-banner.tsx
import Image from 'next/image';

export function HeroBanner() {
  return (
    <Image
      src="/images/hero-nusamarket.png"
      alt="Kurasi Produk Lokal NusaMarket"
      width={1200}
      height={630}
      priority
      sizes="(max-width: 768px) 100vw, 1200px"
    />
  );
}
