// File: test/design-system-a11y.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { App } from '../src/app.tsx';
import { Button } from '../src/components/ui/button.tsx';
import { cn } from '../src/lib/cn.ts';

afterEach(() => {
  cleanup();
});

describe('Modul 10 · Design System & WCAG 2.2 AA', () => {
  it('menyelesaikan konflik class Tailwind memakai cn dan varian Button cva', () => {
    expect(cn('px-4 py-2 bg-white', 'px-2 bg-slate-900')).toBe('py-2 px-2 bg-slate-900');

    render(
      <Button variant="danger" size="sm" className="px-6">
        Batalkan
      </Button>,
    );
    const btn = screen.getByRole('button', { name: 'Batalkan' });
    expect(btn.className).toContain('bg-danger');
    expect(btn.className).toContain('px-6');
  });

  it('menggerakkan fokus keyboard dan tabIndex dengan roving tabindex', async () => {
    const user = userEvent.setup();
    render(<App />);

    const firstRadio = screen.getByRole('radio', { name: /09:00 WIB/ });
    const secondRadio = screen.getByRole('radio', { name: /10:00 WIB/ });
    const lastRadio = screen.getByRole('radio', { name: /13:00 WIB/ });

    firstRadio.focus();
    expect(firstRadio.tabIndex).toBe(0);
    expect(secondRadio.tabIndex).toBe(-1);

    await user.keyboard('{ArrowRight}');
    expect(document.activeElement).toBe(secondRadio);
    expect(secondRadio.tabIndex).toBe(0);
    expect(firstRadio.tabIndex).toBe(-1);

    await user.keyboard('{End}');
    expect(document.activeElement).toBe(lastRadio);

    await user.keyboard('{Home}');
    expect(document.activeElement).toBe(firstRadio);
  });

  it('membuka Radix Dialog aksesibel, menutup lewat Escape, dan mengumumkan status konfirmasi', async () => {
    const user = userEvent.setup();
    render(<App />);

    const trigger = screen.getByRole('button', { name: 'Konfirmasi slot 09:00' });
    await user.click(trigger);
    expect(await screen.findByRole('dialog')).toBeTruthy();

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(trigger);

    await user.click(trigger);
    await user.click(await screen.findByRole('button', { name: 'Ya, konfirmasi' }));

    const status = await screen.findByRole('status');
    expect(status.textContent).toContain('Booking slot 09:00');
    expect(status.textContent).toContain('120.000');
  });
});
