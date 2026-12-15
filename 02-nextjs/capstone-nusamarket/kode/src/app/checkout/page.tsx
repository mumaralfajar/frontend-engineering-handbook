// File: src/app/checkout/page.tsx
import { QrisCheckoutClient } from '../../components/qris-checkout-client';

export default function CheckoutPage() {
  return (
    <main>
      <h1>Checkout QRIS NusaMarket (M2)</h1>
      <QrisCheckoutClient />
    </main>
  );
}
