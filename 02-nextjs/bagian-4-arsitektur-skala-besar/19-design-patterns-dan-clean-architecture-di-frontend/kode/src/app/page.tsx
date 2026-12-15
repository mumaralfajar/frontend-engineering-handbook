// File: src/app/page.tsx
import { PaymentSelector } from '../components/payment-selector';

export default function HomePage() {
  return (
    <main>
      <h1>NusaMarket · Clean Architecture & Strategy Pattern (M19)</h1>
      <PaymentSelector />
    </main>
  );
}
