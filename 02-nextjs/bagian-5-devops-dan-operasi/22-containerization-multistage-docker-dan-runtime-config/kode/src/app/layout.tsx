// File: src/app/layout.tsx
import type { ReactNode } from 'react';

export const metadata = {
  title: 'NusaMarket · Modul 22 Docker & Runtime Config',
  description: 'Contoh multi-stage standalone container dan runtime config server',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
