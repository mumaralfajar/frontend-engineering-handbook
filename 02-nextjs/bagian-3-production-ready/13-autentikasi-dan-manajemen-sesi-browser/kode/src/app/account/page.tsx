// File: src/app/account/page.tsx
import { cookies } from 'next/headers';
import { getProtectedOrderSummary } from '../../server/auth-dal';

export default async function AccountPage() {
  const cookieStore = await cookies();
  const sessionToken = cookieStore.get('nusamarket_session')?.value;
  if (!sessionToken) {
    return <p>Silakan masuk terlebih dahulu.</p>;
  }

  const summary = await getProtectedOrderSummary(`nusamarket_session=${sessionToken}`);
  return (
    <main>
      <h1>Akun {summary.userId}</h1>
      <p>Total pesanan: {summary.ordersCount}</p>
    </main>
  );
}
