// File: test/customer-contact-form.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { CustomerContactForm } from '../src/customer-contact-form.tsx';

afterEach(() => {
  cleanup();
});

describe('Latihan 1 · CustomerContactForm', () => {
  it('memindahkan fokus ke field invalid pertama lalu sukses saat diperbaiki', async () => {
    const user = userEvent.setup();
    render(<CustomerContactForm />);

    await user.click(screen.getByRole('button', { name: 'Simpan kontak' }));

    expect(screen.getByRole('alert').textContent).toContain('Nama pelanggan minimal 2 karakter');
    const nameInput = screen.getByLabelText('Nama pelanggan');
    expect(document.activeElement).toBe(nameInput);

    await user.type(nameInput, 'Dina');
    await user.type(screen.getByLabelText('Nomor WhatsApp'), '081234567890');
    await user.click(screen.getByRole('button', { name: 'Simpan kontak' }));

    expect(screen.getByRole('status').textContent).toContain('Kontak Dina tersimpan.');
  });
});
