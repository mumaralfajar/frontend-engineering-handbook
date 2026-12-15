// File: test/service-addons-form.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { ServiceAddonsForm } from '../src/service-addons-form.tsx';

afterEach(() => {
  cleanup();
});

describe('Latihan 3 · ServiceAddonsForm', () => {
  it('menghitung subtotal integer rupiah dan menolak DP melebihi total', async () => {
    const user = userEvent.setup();
    render(<ServiceAddonsForm />);

    await user.click(screen.getByRole('button', { name: 'Tambah item' }));
    await user.type(screen.getByLabelText('Tambahan 2'), 'Masker Wajah');

    const dpInput = screen.getByLabelText('Uang muka (DP)');
    await user.clear(dpInput);
    await user.type(dpInput, '300000');
    await user.click(screen.getByRole('button', { name: 'Hitung & simpan' }));

    expect(await screen.findByRole('alert')).toBeTruthy();

    await user.clear(dpInput);
    await user.type(dpInput, '75000');
    await user.click(screen.getByRole('button', { name: 'Hitung & simpan' }));

    const status = await screen.findByRole('status');
    expect(status.textContent).toContain('165.000');
  });
});
