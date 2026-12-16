// File: src/app/layout.tsx
import type { ReactNode } from 'react';

export const metadata = {
  title: 'NusaMarket · Modul 29 Technical SEO & OpenGraph',
  description: 'generateMetadata, JSON-LD, opengraph-image, sitemap, dan robots',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
