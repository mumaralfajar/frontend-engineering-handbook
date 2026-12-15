// File: src/app/layout.tsx
import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { AnalyticsScript } from '../components/analytics-script';

export const metadata: Metadata = {
  title: 'Modul 12 Next.js — Performa Rendering & CWV',
  description: 'Partial Prerendering, next/image LCP priority, next/script, dan Core Web Vitals',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id">
      <body>
        {children}
        <AnalyticsScript />
      </body>
    </html>
  );
}
