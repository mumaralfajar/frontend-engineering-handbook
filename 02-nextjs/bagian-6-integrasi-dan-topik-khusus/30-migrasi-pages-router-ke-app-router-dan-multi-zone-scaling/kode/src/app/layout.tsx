// File: src/app/layout.tsx
import type { ReactNode } from 'react';

export const metadata = {
  title: 'NusaMarket · Modul 30 Migrasi Pages → App Router',
  description: 'Audit konflik rute, pemetaan data fetcher, dan Multi-Zone scaling',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
