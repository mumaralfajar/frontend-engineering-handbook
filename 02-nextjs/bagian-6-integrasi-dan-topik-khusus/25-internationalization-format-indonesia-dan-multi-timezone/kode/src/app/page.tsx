// File: src/app/page.tsx
import Link from 'next/link';

export default function RootPage() {
  return (
    <main>
      <h1>NusaMarket Multilingual</h1>
      <p>
        Pilih bahasa: <Link href="/id">Bahasa Indonesia</Link> |{' '}
        <Link href="/en">English</Link>
      </p>
    </main>
  );
}
