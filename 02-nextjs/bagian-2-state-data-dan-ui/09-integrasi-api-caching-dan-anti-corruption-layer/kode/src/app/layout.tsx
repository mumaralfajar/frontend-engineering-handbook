// File: src/app/layout.tsx
import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'Modul 09 Next.js — Cache Components, ACL & BFF',
  description: 'use cache, cacheTag, updateTag, Zod 4 ACL, RFC 9457, dan TanStack Query',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
