// File: src/app/page.tsx
import { OrderStatusLive } from '../components/order-status-live';

export default function HomePage() {
  return (
    <main>
      <h1>NusaMarket · Status Pembayaran QRIS Live (M11)</h1>
      <OrderStatusLive orderId="INV-NM-2026" />
    </main>
  );
}
