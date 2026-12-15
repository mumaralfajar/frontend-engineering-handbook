// File: src/app/layout.tsx
import type { ReactNode } from 'react';

export const metadata = {
  title: 'NusaMarket · Modul 23 CI/CD & Feature Flags',
  description: 'OpenFeature server-side tanpa flicker dan supply chain security',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
