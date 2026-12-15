// File: src/app/layout.tsx
import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { CartProvider } from '../components/cart-provider';

export const metadata: Metadata = {
  title: 'NusaMarket — Data Access Layer, cache() & Context Subtree',
  description: 'Isolasi server-only dan React cache() di Next.js 16',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id">
      <body>
        <CartProvider>{children}</CartProvider>
      </body>
    </html>
  );
}
