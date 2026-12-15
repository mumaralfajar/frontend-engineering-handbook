// File: src/app/layout.tsx
import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'NusaMarket — Consumer E-Commerce & Editorial (M1)',
  description: 'Katalog produk lokal kurasi dan artikel editorial nusamarket.test',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id">
      <body>
        <header>
          <nav aria-label="Navigasi NusaMarket">
            <Link href="/">Beranda</Link> | <Link href="/products">Katalog Produk</Link> |{' '}
            <Link href="/articles/jejak-kopi-gayo">Editorial</Link>
          </nav>
        </header>
        {children}
      </body>
    </html>
  );
}
