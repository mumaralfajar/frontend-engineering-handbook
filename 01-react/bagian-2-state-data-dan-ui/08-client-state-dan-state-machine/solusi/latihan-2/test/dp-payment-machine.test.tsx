// File: test/dp-payment-machine.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { DpPaymentMachine } from '../src/dp-payment-machine.tsx';

afterEach(() => {
  cleanup();
});

describe('Latihan 2 · DpPaymentMachine', () => {
  it('memulihkan error lalu menyelesaikan pembayaran DP', async () => {
    const user = userEvent.setup();
    let count = 0;

    render(
      <DpPaymentMachine
        onPay={async () => {
          count += 1;
          if (count === 1) {
            return { ok: false, message: 'Gateway QRIS timeout.' };
          }
          return { ok: true, receiptNo: 'DP-88' };
        }}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Bayar DP Rp75.000' }));
    expect((await screen.findByRole('alert')).textContent).toBe('Gateway QRIS timeout.');

    await user.click(screen.getByRole('button', { name: 'Bayar DP Rp75.000' }));
    expect((await screen.findByRole('status')).textContent).toContain('DP-88');
  });
});
