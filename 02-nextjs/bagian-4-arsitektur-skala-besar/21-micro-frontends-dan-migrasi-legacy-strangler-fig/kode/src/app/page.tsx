// File: src/app/page.tsx
import { ZoneLink } from '../components/zone-link';

export default function HomePage() {
  return (
    <main>
      <h1>NusaMarket · Multi-Zones & Strangler Fig (M21)</h1>
      <nav>
        <ZoneLink currentPath="/" href="/products">
          Katalog (Soft Link)
        </ZoneLink>{' '}
        |{' '}
        <ZoneLink currentPath="/" href="/editorial/jejak-kopi-gayo">
          Editorial (Hard Anchor)
        </ZoneLink>
      </nav>
    </main>
  );
}
