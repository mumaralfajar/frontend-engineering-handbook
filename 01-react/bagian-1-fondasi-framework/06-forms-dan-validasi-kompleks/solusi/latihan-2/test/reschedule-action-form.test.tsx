// File: test/reschedule-action-form.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { RescheduleActionForm } from '../src/reschedule-action-form.tsx';

afterEach(() => {
  cleanup();
});

describe('Latihan 2 · RescheduleActionForm', () => {
  it('memulihkan 409 Conflict ke slot alternatif dan mengirim Idempotency-Key unik', async () => {
    const user = userEvent.setup();
    const keys: string[] = [];

    render(
      <RescheduleActionForm
        submitter={async (payload) => {
          keys.push(payload.idempotencyKey);
          if (payload.targetSlot === '13:00') {
            return {
              ok: false,
              status: 409,
              detail: 'Slot 13:00 sudah penuh.',
              alternativeSlots: ['14:00'],
            };
          }
          return { ok: true, targetSlot: payload.targetSlot };
        }}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Pindahkan jadwal' }));
    expect(await screen.findByRole('alert')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Pilih 14:00' }));
    await user.click(screen.getByRole('button', { name: 'Pindahkan jadwal' }));

    const status = await screen.findByRole('status');
    expect(status.textContent).toContain('Jadwal dipindahkan ke 14:00.');
    expect(keys).toHaveLength(2);
    expect(keys[0]).not.toBe(keys[1]);
  });
});
