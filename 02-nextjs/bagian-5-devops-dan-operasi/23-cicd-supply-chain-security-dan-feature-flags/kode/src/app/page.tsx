// File: src/app/page.tsx
import { headers } from 'next/headers';
import { CHECKOUT_V2_FLAG, evaluateBooleanFlag } from '@/lib/feature-flags';

export default async function HomePage() {
  const h = await headers();
  const flagFromProxy = h.get('x-nusamarket-checkout-v2');
  const checkoutV2 =
    flagFromProxy !== null
      ? flagFromProxy === 'on'
      : evaluateBooleanFlag(CHECKOUT_V2_FLAG, {
          targetingKey: h.get('x-user-id') ?? 'anonymous',
          tenantId: h.get('x-tenant-id') ?? undefined,
        });

  return (
    <main>
      <h1>NusaMarket Feature Flags & Security</h1>
      <p>Varian Checkout V2 (Server SSR): {checkoutV2 ? 'Aktif' : 'Kontrol'}</p>
    </main>
  );
}
