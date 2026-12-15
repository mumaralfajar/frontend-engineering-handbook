// File: apps/storefront/src/app/layout.tsx
import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'Modul 20 Next.js — Monorepo Storefront',
  description: 'Next.js 16 transpilePackages dengan @nusamarket/ui dan @nusamarket/contracts',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
