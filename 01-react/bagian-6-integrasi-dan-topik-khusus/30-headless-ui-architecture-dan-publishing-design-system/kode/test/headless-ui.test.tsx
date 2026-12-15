// File: test/headless-ui.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/app.tsx';
import { Slot } from '../src/headless/slot.tsx';
import { SlotPicker } from '../src/headless/slot-picker.tsx';
import { validateDesignSystemPackageJson } from '../src/publishing/exports-audit.ts';

afterEach(() => {
  cleanup();
});

describe('Modul 30 — Headless UI & Publishing Design System', () => {
  it('menggabungkan props, className, dan onClick pada primitif Slot (asChild)', async () => {
    const parentClick = vi.fn();
    const childClick = vi.fn();
    const user = userEvent.setup();

    render(
      <Slot className="slot-base" onClick={parentClick}>
        <a href="#slot" className="custom-link" onClick={childClick}>
          Pilih Jadwal
        </a>
      </Slot>,
    );

    const link = screen.getByRole('link', { name: 'Pilih Jadwal' });
    expect(link.className).toContain('slot-base');
    expect(link.className).toContain('custom-link');
    await user.click(link);
    expect(childClick).toHaveBeenCalledTimes(1);
    expect(parentClick).toHaveBeenCalledTimes(1);
  });

  it('mendukung navigasi keyboard roving tabindex dan mode uncontrolled pada SlotPicker', async () => {
    const user = userEvent.setup();
    render(
      <SlotPicker
        options={[
          { id: 'A', label: 'Pagi' },
          { id: 'B', label: 'Siang' },
        ]}
      />,
    );

    const pagi = screen.getByRole('radio', { name: 'Pagi' });
    const siang = screen.getByRole('radio', { name: 'Siang' });
    expect(pagi.getAttribute('data-state')).toBe('selected');

    pagi.focus();
    await user.keyboard('{ArrowRight}');
    expect(siang.getAttribute('data-state')).toBe('selected');
  });

  it('memvalidasi konfigurasi exports & sideEffects package.json sebelum publish', () => {
    expect(validateDesignSystemPackageJson({ type: 'commonjs' }).length).toBeGreaterThanOrEqual(3);
    render(<App />);
    expect(screen.getByTestId('publish-status').textContent).toBe('SIAP PUBLISH ESM');
  });
});
