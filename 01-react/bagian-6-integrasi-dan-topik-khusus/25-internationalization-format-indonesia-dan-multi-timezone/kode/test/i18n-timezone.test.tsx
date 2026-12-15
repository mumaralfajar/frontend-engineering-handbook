// File: test/i18n-timezone.test.tsx
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { App } from '../src/app.tsx';
import { getLocaleDirection } from '../src/i18n/dictionaries.ts';
import { formatIdrFromRupiah, formatOutletDateTime } from '../src/i18n/format-indonesia.ts';

afterEach(() => {
  cleanup();
});

describe('Modul 25 — i18n, Format Indonesia & Multi-Timezone', () => {
  it('mengonversi UTC ke WIB, WITA, dan WIT secara deterministik', () => {
    const utc = '2026-12-16T02:30:00.000Z';
    expect(formatOutletDateTime(utc, 'Asia/Jakarta', 'id')).toContain('09.30 WIB');
    expect(formatOutletDateTime(utc, 'Asia/Makassar', 'id')).toContain('10.30 WITA');
    expect(formatOutletDateTime(utc, 'Asia/Jayapura', 'id')).toContain('11.30 WIT');
  });

  it('memformat IDR tanpa floating-point drift dan menolak desimal non-integer', () => {
    const formatted = formatIdrFromRupiah(150000);
    expect(formatted).toContain('Rp');
    expect(formatted).toContain('150.000');
    expect(() => formatIdrFromRupiah(150.5)).toThrow(/bilangan bulat/i);
  });

  it('menentukan arah teks LTR/RTL dengan benar', () => {
    expect(getLocaleDirection('id')).toBe('ltr');
    expect(getLocaleDirection('ar-SA')).toBe('rtl');
  });

  it('memuat kamus lazy ID/EN, mengubah pluralisasi, dan mengganti timezone di UI', async () => {
    const user = userEvent.setup();
    render(<App />);

    await waitFor(() => {
      expect(screen.getByTestId('page-title').textContent).toBe('Konsol Jadwal Multi-Timezone AntreRapi');
    });

    await user.click(screen.getByRole('button', { name: /ganti bahasa/i }));
    await waitFor(() => {
      expect(screen.getByTestId('page-title').textContent).toBe('AntreRapi Multi-Timezone Schedule Console');
    });
    expect(screen.getByTestId('plural-summary').textContent).toBe('1 patient waiting in queue');

    await user.click(screen.getByRole('button', { name: /ubah antrean/i }));
    expect(screen.getByTestId('plural-summary').textContent).toBe('3 patients waiting in queue');

    await user.selectOptions(screen.getByLabelText(/outlet timezone/i), 'Asia/Makassar');
    expect(screen.getByTestId('formatted-time').textContent).toContain('10.30 WITA');
  });
});
