// File: src/app/layout.tsx
import type { ReactNode } from 'react';

export const metadata = {
  title: 'NusaMarket · Modul 26 AI Streaming & MCP',
  description: 'Route Handler AI streaming aman, Server Tool MCP, dan Generative UI Zod',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
