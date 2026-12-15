// File: src/components/theme-toggle.tsx
'use client';

import { useState } from 'react';

export function ThemeToggle() {
  const [theme, setTheme] = useState<'light' | 'dark'>('light');

  function toggle() {
    const next = theme === 'light' ? 'dark' : 'light';
    setTheme(next);
    document.documentElement.dataset.theme = next;
    try {
      window.localStorage.setItem('nusamarket.theme', next);
    } catch {
      // Abaikan saat storage tidak tersedia.
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={theme === 'dark'}
      data-testid="theme-toggle"
    >
      Tema: {theme === 'dark' ? 'Gelap' : 'Terang'}
    </button>
  );
}
