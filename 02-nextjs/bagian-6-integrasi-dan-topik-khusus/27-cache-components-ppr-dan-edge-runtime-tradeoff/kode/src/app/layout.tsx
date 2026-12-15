// File: src/app/layout.tsx
import type { ReactNode } from 'react';

export const metadata = {
  title: 'NusaMarket · Modul 27 Cache Components & PPR',
  description: 'use cache, Partial Prerendering, dan Node.js vs Edge runtime',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
