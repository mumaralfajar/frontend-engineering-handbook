// File: src/app/page.tsx
import { CheckoutStepper } from '../components/checkout-stepper';
import { CheckoutStoreProvider } from '../components/checkout-store-provider';
import type { CartLineItem } from '../lib/checkout-fsm';

const INITIAL_CART: readonly CartLineItem[] = [
  { id: 'NM-101', name: 'Kopi Arabika Gayo 250g', priceIdr: 85000, quantity: 2 },
];

export default function HomePage() {
  return (
    <main>
      <h1>NusaMarket · Checkout Bertahap (M08)</h1>
      <CheckoutStoreProvider initialItems={INITIAL_CART}>
        <CheckoutStepper />
      </CheckoutStoreProvider>
    </main>
  );
}
