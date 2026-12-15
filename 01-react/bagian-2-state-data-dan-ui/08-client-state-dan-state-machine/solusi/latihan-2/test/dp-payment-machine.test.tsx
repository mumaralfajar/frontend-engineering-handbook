// File: test/dp-payment-machine.test.tsx
import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { DpPaymentMachine } from '../src/dp-payment-machine.tsx';

afterEach(() => {
  cleanup();
});

describe('Latihan 2 · DpPaymentMachine', () => {
  it('menonaktifkan tombol saat paying, memulihkan error, lalu menyelesaikan pembayaran DP', async () => {
    const user = userEvent.setup();
    let count = 0;
    let resolveFirst!: (res: { ok: false; message: string }) => void;

    render(
      <DpPaymentMachine
        onPay={() => {
          count += 1;
          if (count === 1) {
            return new Promise((resolve) => {
              resolveFirst = resolve;
            });
          }
          return Promise.resolve({ ok: true, receiptNo: 'DP-88' });
        }}
      />,
    );

    const payButton = screen.getByRole('button', { name: /Bayar DP/ });
    await user.click(payButton);

    const pendingButton = screen.getByRole('button', { name: 'Memproses...' }) as HTMLButtonElement;
    expect(pendingButton.disabled).toBe(true);

    await act(async () => {
      resolveFirst({ ok: false, message: 'Gateway QRIS timeout.' });
    });

    expect((await screen.findByRole('alert')).textContent).toBe('Gateway QRIS timeout.');

    await user.click(screen.getByRole('button', { name: /Bayar DP/ }));
    expect((await screen.findByRole('status')).textContent).toContain('DP-88');
  });
});
