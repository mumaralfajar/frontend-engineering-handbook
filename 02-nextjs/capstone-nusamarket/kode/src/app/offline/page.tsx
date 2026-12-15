// File: src/app/offline/page.tsx
import { StatusBadge } from '@nusamarket/ui';

export default function OfflinePage() {
  return (
    <main>
      <StatusBadge tone="warning">Offline</StatusBadge>
      <h1>Mode Offline NusaMarket</h1>
      <p>
        Koneksi internet terputus. Halaman ini disajikan dari app-shell
        Serwist PWA agar Anda tetap memperoleh status yang jelas.
      </p>
    </main>
  );
}
