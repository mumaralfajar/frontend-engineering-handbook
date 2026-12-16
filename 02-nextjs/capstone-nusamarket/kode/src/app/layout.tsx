// File: src/app/layout.tsx
import type { Metadata } from 'next';
import { Plus_Jakarta_Sans } from 'next/font/google';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { ServiceWorkerRegister } from '../components/service-worker-register';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-sans',
});

export const metadata: Metadata = {
  metadataBase: new URL('https://nusamarket.test'),
  title: 'NusaMarket — Consumer E-Commerce & Editorial (M1–M5)',
  description: 'Katalog produk lokal kurasi dan artikel editorial nusamarket.test',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id" className={plusJakarta.variable}>
      <body>
        <header>
          <nav aria-label="Navigasi NusaMarket">
            <Link href="/">Beranda</Link> | <Link href="/products">Katalog Produk</Link> |{' '}
            <Link href="/articles/jejak-kopi-gayo">Editorial</Link> |{' '}
            <Link href="/checkout">Checkout QRIS</Link> |{' '}
            <Link href="/account">Akun</Link>
          </nav>
        </header>
        <ServiceWorkerRegister />
        {children}
      </body>
    </html>
  );
}
