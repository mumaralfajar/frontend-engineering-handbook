// File: src/app/layout.tsx
import type { Metadata } from 'next';
import { Plus_Jakarta_Sans } from 'next/font/google';
import type { ReactNode } from 'react';
import './globals.css';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-jakarta',
});

const THEME_INIT_SCRIPT = `
try {
  var t = localStorage.getItem('nusamarket.theme');
  if (t === 'dark' || t === 'light') document.documentElement.dataset.theme = t;
} catch (e) {}
`;

export const metadata: Metadata = {
  title: 'Modul 10 Next.js — Design System & Aksesibilitas',
  description: 'Tailwind CSS 4.3, next/font/google, FOUC-free dark mode, dan WCAG 2.2 AA',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id" className={plusJakarta.variable} suppressHydrationWarning>
      <body className="font-sans">
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        <a href="#main-content" className="sr-only focus:not-sr-only">
          Langsung ke konten utama
        </a>
        {children}
      </body>
    </html>
  );
}
