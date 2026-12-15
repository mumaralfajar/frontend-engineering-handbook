// File: src/app/page.tsx
import { EditorialCardRsc } from '../components/editorial-card-rsc';
import { VoucherCheckerIsland } from '../components/voucher-checker-island';

export default function HomePage() {
  return (
    <main>
      <h1>NusaMarket · Piramida Testing (M15)</h1>
      <EditorialCardRsc slug="jejak-kopi-gayo" />
      <VoucherCheckerIsland />
    </main>
  );
}
