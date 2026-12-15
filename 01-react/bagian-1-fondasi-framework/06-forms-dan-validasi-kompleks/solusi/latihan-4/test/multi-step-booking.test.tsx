// File: test/multi-step-booking.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { MultiStepBooking } from '../src/multi-step-booking.tsx';

afterEach(() => {
  cleanup();
});

describe('Latihan 4 · MultiStepBooking', () => {
  it('memvalidasi step 1 dan menjaga nilai input saat kembali lalu lanjut', async () => {
    const user = userEvent.setup();
    render(<MultiStepBooking />);

    await user.click(screen.getByRole('button', { name: 'Lanjut' }));
    expect(await screen.findByRole('alert')).toBeTruthy();

    await user.type(screen.getByLabelText('Layanan'), 'Hair Spa');
    await user.click(screen.getByRole('button', { name: 'Lanjut' }));

    expect(await screen.findByLabelText('Pelanggan')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Kembali' }));

    expect((screen.getByLabelText('Layanan') as HTMLInputElement).value).toBe('Hair Spa');

    await user.click(screen.getByRole('button', { name: 'Lanjut' }));
    await user.type(screen.getByLabelText('Pelanggan'), 'Bima');
    await user.click(screen.getByRole('button', { name: 'Kirim' }));

    expect(screen.getByRole('status').textContent).toBe('Bima — Hair Spa (Rani)');
  });
});
