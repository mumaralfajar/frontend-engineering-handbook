// File: test/client-state-fsm.test.tsx
import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { CheckinFsmPanel } from '../src/components/checkin-fsm-panel.tsx';
import { ConsolePreferencesBar } from '../src/components/console-preferences-bar.tsx';
import { checkinFsmReducer, INITIAL_CHECKIN_STATE } from '../src/domain/checkin-fsm.ts';
import { useConsoleUiStore } from '../src/stores/console-ui-store.ts';

afterEach(() => {
  cleanup();
  localStorage.clear();
  useConsoleUiStore.getState().resetAll();
});

describe('Modul 08 · Client state & state machine', () => {
  it('menolak transisi ilegal dan double-submit pada reducer FSM murni', () => {
    const illegalFromIdle = checkinFsmReducer(INITIAL_CHECKIN_STATE, {
      type: 'SUBMIT_SUCCESS',
      receiptId: 'RCPT-BAD',
    });
    expect(illegalFromIdle).toEqual({ status: 'idle' });

    const confirming = checkinFsmReducer(INITIAL_CHECKIN_STATE, {
      type: 'OPEN_CONFIRM',
      bookingCode: 'AR-101',
      dpRupiah: 50000,
      idempotencyKey: 'key-1',
    });
    const submitting = checkinFsmReducer(confirming, { type: 'SUBMIT' });
    expect(submitting.status).toBe('submitting');

    // Double-submit diabaikan
    const doubleSubmit = checkinFsmReducer(submitting, { type: 'SUBMIT' });
    expect(doubleSubmit).toBe(submitting);
  });

  it('menjalankan transisi idle -> confirming -> submitting -> conflict -> confirming -> confirmed di UI', async () => {
    const user = userEvent.setup();
    let attempt = 0;

    render(
      <CheckinFsmPanel
        submitter={async () => {
          attempt += 1;
          if (attempt === 1) {
            return {
              ok: false,
              status: 409,
              detail: 'Slot 10:00 baru terisi.',
              alternativeSlots: ['10:30'],
            };
          }
          return { ok: true, receiptId: 'RCPT-OK-2' };
        }}
      />,
    );

    expect(screen.getByTestId('fsm-status').textContent).toBe('idle');
    await user.click(screen.getByRole('button', { name: 'Mulai konfirmasi check-in AR-101' }));
    expect(screen.getByTestId('fsm-status').textContent).toBe('confirming');

    await user.click(screen.getByRole('button', { name: 'Kirim konfirmasi' }));
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.getByTestId('fsm-status').textContent).toBe('conflict');

    await user.click(screen.getByRole('button', { name: /Coba slot alternatif/ }));
    expect(screen.getByTestId('fsm-status').textContent).toBe('confirming');

    await user.click(screen.getByRole('button', { name: 'Kirim konfirmasi' }));
    expect((await screen.findByRole('status')).textContent).toContain('RCPT-OK-2');
    expect(screen.getByTestId('fsm-status').textContent).toBe('confirmed');
  });

  it('memulihkan FSM ke error saat submitter melempar rejection jaringan', async () => {
    const user = userEvent.setup();

    render(
      <CheckinFsmPanel
        submitter={async () => {
          throw new Error('Koneksi terputus');
        }}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Mulai konfirmasi check-in AR-101' }));
    await user.click(screen.getByRole('button', { name: 'Kirim konfirmasi' }));

    expect((await screen.findByRole('alert')).textContent).toContain('Koneksi terputus');
    expect(screen.getByTestId('fsm-status').textContent).toBe('failed');
  });

  it('mengisolasi render dengan useShallow, menyimpan persist ke localStorage, dan mereset filter saat switchTenant', async () => {
    const user = userEvent.setup();
    let renderCount = 0;

    render(<ConsolePreferencesBar onRenderCount={() => { renderCount += 1; }} />);
    expect(renderCount).toBe(1);

    // Ubah slice lain (drawerOpen / selectedStaffFilter): ConsolePreferencesBar tidak re-render
    act(() => {
      useConsoleUiStore.getState().setDrawerOpen(true);
      useConsoleUiStore.getState().setStaffFilter('Rani');
    });
    expect(renderCount).toBe(1);

    await user.click(screen.getByRole('button', { name: /Mode tampilan:/ }));
    expect(renderCount).toBe(2);

    await user.selectOptions(
      screen.getByLabelText('Tenant aktif:'),
      'klinik-sehat.antrerapi.test',
    );
    expect(useConsoleUiStore.getState().selectedStaffFilter).toBe('SEMUA');
    expect(useConsoleUiStore.getState().drawerOpen).toBe(false);

    const persisted = localStorage.getItem('antrerapi-console-ui-v1');
    expect(persisted).toContain('klinik-sehat.antrerapi.test');
    expect(persisted).toContain('"compactDensity":true');
  });
});
