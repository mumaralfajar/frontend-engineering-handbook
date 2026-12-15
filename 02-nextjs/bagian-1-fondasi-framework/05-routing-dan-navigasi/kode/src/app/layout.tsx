// File: src/app/layout.tsx
import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'NusaMarket — Routing & Navigasi App Router',
  description: 'Dynamic segments, route groups, loading.tsx, error.tsx, not-found.tsx',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id">
      <body>
        <nav aria-label="Navigasi utama">
          <Link href="/">Beranda</Link> | <Link href="/products/kopi-gayo">Kopi Gayo</Link> |{' '}
          <Link href="/articles/panduan-seduh">Editorial</Link>
        </nav>
        {children}
      </body>
    </html>
  );
}
