// File: test/optimistic-queue-item.test.tsx
import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { OptimisticQueueItem } from '../src/optimistic-queue-item.tsx';

afterEach(() => {
  cleanup();
});

describe('Latihan 4 · OptimisticQueueItem', () => {
  it('menampilkan CHECKIN seketika lalu rollback ke MENUNGGU jika server menolak', async () => {
    const user = userEvent.setup();
    let resolveFn!: (ok: boolean) => void;

    render(
      <OptimisticQueueItem
        onCheckin={() =>
          new Promise<boolean>((resolve) => {
            resolveFn = resolve;
          })
        }
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Check-in cepat' }));
    expect(screen.getByTestId('opt-status').textContent).toBe('CHECKIN');

    await act(async () => {
      resolveFn(false);
    });
    expect(screen.getByTestId('opt-status').textContent).toBe('MENUNGGU');
  });
});
