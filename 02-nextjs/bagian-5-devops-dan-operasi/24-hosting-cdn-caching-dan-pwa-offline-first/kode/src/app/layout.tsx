// File: src/app/layout.tsx
import type { ReactNode } from 'react';
import { ServiceWorkerRegister } from '@/components/service-worker-register';

export const metadata = {
  title: 'NusaMarket · Modul 24 CDN Caching & PWA',
  description: 'Header Cache-Control CDN dan PWA offline-first aman autentikasi',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id">
      <body>
        <ServiceWorkerRegister />
        {children}
      </body>
    </html>
  );
}
