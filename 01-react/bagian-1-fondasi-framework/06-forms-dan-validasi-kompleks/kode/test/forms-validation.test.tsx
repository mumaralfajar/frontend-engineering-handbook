// File: test/forms-validation.test.tsx
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { BookingWizardForm } from '../src/components/booking-wizard-form.tsx';
import {
  QuickCheckinForm,
  type CheckinPayload,
  type ProblemDetails,
} from '../src/components/quick-checkin-form.tsx';

afterEach(() => {
  cleanup();
});

describe('Modul 06 · Forms & validasi kompleks', () => {
  it('menonaktifkan submit saat pending Form Action dan memulihkan 409 Conflict RFC 9457', async () => {
    const user = userEvent.setup();
    const receivedKeys: string[] = [];
    let releaseFirstRequest: (() => void) | undefined;

    const mockSubmit = (payload: CheckinPayload) => {
      receivedKeys.push(payload.idempotencyKey);
      if (payload.slotTime === '10:00') {
        return new Promise<
          { ok: true; bookingCode: string; slotTime: string } | { ok: false; problem: ProblemDetails }
        >((resolve) => {
          releaseFirstRequest = () =>
            resolve({
              ok: false,
              problem: {
                type: 'https://antrerapi.test/errors/slot-conflict',
                title: 'Slot sudah terisi',
                status: 409,
                detail: 'Slot 10:00 sudah dipakai.',
                alternativeSlots: ['10:30'],
              },
            });
        });
      }
      return Promise.resolve({
        ok: true as const,
        bookingCode: payload.bookingCode,
        slotTime: payload.slotTime,
      });
    };

    render(<QuickCheckinForm onSubmitCheckin={mockSubmit} />);

    const submitBtn = screen.getByRole('button', { name: 'Konfirmasi check-in' });
    await user.click(submitBtn);

    const pendingBtn = await screen.findByRole('button', { name: 'Memproses check-in...' });
    expect((pendingBtn as HTMLButtonElement).disabled).toBe(true);

    releaseFirstRequest?.();

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('409 Slot sudah terisi');

    await user.click(screen.getByRole('button', { name: 'Pakai slot 10:30' }));
    await user.click(screen.getByRole('button', { name: 'Konfirmasi check-in' }));

    const success = await screen.findByRole('status');
    expect(success.textContent).toContain('Check-in AR-2026-041 berhasil pada slot 10:30');
    expect(receivedKeys).toHaveLength(2);
    expect(receivedKeys[0]).not.toBe(receivedKeys[1]);
  });

  it('menolak DP melebihi total tagihan dan memindahkan fokus ke error summary', async () => {
    const user = userEvent.setup();
    render(<BookingWizardForm />);

    const dpInput = screen.getByLabelText(/Uang muka \/ DP/i);
    await user.clear(dpInput);
    await user.type(dpInput, '500000');

    await user.click(screen.getByRole('button', { name: 'Lanjut ke data pelanggan' }));

    const summary = await screen.findByRole('alert');
    expect(summary.textContent).toContain('melebihi total tagihan');
    await waitFor(() => {
      expect(document.activeElement).toBe(summary);
    });
  });

  it('mendukung tambah/hapus field array dan menyelesaikan wizard multi-step', async () => {
    const user = userEvent.setup();
    render(<BookingWizardForm />);

    await user.click(screen.getByRole('button', { name: '+ Tambah layanan tambahan' }));
    const secondAddonName = screen.getByLabelText('Nama tambahan #2');
    await user.type(secondAddonName, 'Vitamin Rambut');

    await user.click(screen.getByRole('button', { name: 'Hapus layanan tambahan #2' }));
    expect(screen.queryByLabelText('Nama tambahan #2')).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Lanjut ke data pelanggan' }));

    expect(await screen.findByLabelText('Nama pelanggan')).toBeTruthy();

    await user.type(screen.getByLabelText('Nama pelanggan'), 'Siti Rahma');
    await user.type(screen.getByLabelText('Nomor telepon pelanggan'), '081234568901');
    await user.click(screen.getByRole('button', { name: 'Simpan booking' }));

    const statusBanner = await screen.findByRole('status');
    expect(statusBanner.textContent).toContain('Siti Rahma (0812-****-8901)');
    expect(statusBanner.textContent).toContain('155.000');
  });
});
