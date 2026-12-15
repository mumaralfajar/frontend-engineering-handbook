// File: src/components/hero-banner.tsx
import Image from 'next/image';

export function HeroBanner() {
  return (
    <section aria-label="Banner Unggulan NusaMarket">
      <Image
        src="/images/hero-gayo.png"
        alt="Panen Kopi Arabika Dataran Tinggi Gayo NusaMarket"
        width={1200}
        height={630}
        priority
        sizes="(max-width: 768px) 100vw, 1200px"
      />
    </section>
  );
}
