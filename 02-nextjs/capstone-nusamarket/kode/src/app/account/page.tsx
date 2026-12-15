// File: src/app/account/page.tsx
import { cookies } from 'next/headers';
import { Suspense } from 'react';
import {
  maskCustomerEmail,
  NUSA_SESSION_COOKIE,
  requireAuthenticatedSession,
} from '../../server/session-dal';

async function AccountDetailsContent() {
  const cookieStore = await cookies();
  const token = cookieStore.get(NUSA_SESSION_COOKIE)?.value;
  if (!token) {
    return <p>Silakan masuk untuk melihat riwayat pesanan NusaMarket.</p>;
  }

  try {
    const claims = await requireAuthenticatedSession(token);
    return (
      <section data-testid="account-summary">
        <p>Pengguna: {claims.userId}</p>
        <p>Email (UU PDP): {maskCustomerEmail(claims.email)}</p>
      </section>
    );
  } catch {
    return <p>Sesi tidak valid. Silakan masuk ulang.</p>;
  }
}

export default function AccountPage() {
  return (
    <main>
      <h1>Akun NusaMarket (M3)</h1>
      <Suspense fallback={<p>Memverifikasi sesi akun...</p>}>
        <AccountDetailsContent />
      </Suspense>
    </main>
  );
}
