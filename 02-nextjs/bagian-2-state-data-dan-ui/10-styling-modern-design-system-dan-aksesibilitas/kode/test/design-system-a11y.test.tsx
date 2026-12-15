// File: test/design-system-a11y.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { PromoDialog } from '../src/components/promo-dialog';
import { ThemeToggle } from '../src/components/theme-toggle';
import { Button } from '../src/components/ui/button';

afterEach(() => {
  cleanup();
  delete document.documentElement.dataset.theme;
});

describe('Modul 10 Next.js — Tailwind 4.3 Design System & WCAG 2.2 AA', () => {
  it('menggabungkan varian cva dan twMerge pada Server-compatible Button', () => {
    render(
      <Button variant="outline" className="px-8">
        Filter Kopi
      </Button>,
    );
    const btn = screen.getByRole('button', { name: 'Filter Kopi' });
    expect(btn.className).toContain('px-8');
    expect(btn.className).not.toContain('px-4');
  });

  it('membuka PromoDialog aksesibel dan menutupnya dengan tombol Escape', async () => {
    const user = userEvent.setup();
    render(<PromoDialog />);

    await user.click(screen.getByRole('button', { name: /lihat detail promo/i }));
    const dialog = screen.getByRole('dialog');
    expect(dialog.getAttribute('aria-modal')).toBe('true');

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('mengubah data-theme pada documentElement melalui ThemeToggle', async () => {
    const user = userEvent.setup();
    render(<ThemeToggle />);

    const toggle = screen.getByTestId('theme-toggle');
    await user.click(toggle);
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(toggle.getAttribute('aria-pressed')).toBe('true');
  });
});
