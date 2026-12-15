// File: src/app/layout.tsx
import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'Modul 14 Next.js — Security CSP Nonce & UU PDP',
  description: 'CSP cryptographic nonce di proxy.ts, CSRF Origin check, dan UU PDP masking',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
