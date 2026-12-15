// File: test/cancel-booking-dialog.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { CancelBookingDialog } from '../src/cancel-booking-dialog.tsx';

afterEach(() => {
  cleanup();
});

describe('Latihan 4 · CancelBookingDialog', () => {
  it('menutup dialog lewat Escape dan membatalkan saat Ya diklik', async () => {
    const user = userEvent.setup();
    render(<CancelBookingDialog bookingCode="AR-404" />);

    await user.click(screen.getByRole('button', { name: 'Batalkan AR-404' }));
    expect(await screen.findByRole('dialog')).toBeTruthy();

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Batalkan AR-404' }));
    await user.click(await screen.findByRole('button', { name: 'Ya, batalkan' }));
    expect((await screen.findByRole('status')).textContent).toBe('Reservasi AR-404 dibatalkan.');
  });
});
