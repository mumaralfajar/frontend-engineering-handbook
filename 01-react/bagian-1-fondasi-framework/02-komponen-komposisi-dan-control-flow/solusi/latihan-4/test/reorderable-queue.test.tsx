// File: test/reorderable-queue.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, test } from 'vitest';
import { ReorderableQueue } from '../src/reorderable-queue.tsx';

afterEach(() => {
  cleanup();
});

test('key={bookingId} menjaga state DOM lokal menempel pada pelanggan saat item baru masuk di awal daftar', async () => {
  const user = userEvent.setup();
  const initial = [
    { bookingId: 'BK-201', customerName: 'Rina' },
    { bookingId: 'BK-202', customerName: 'Dodi' },
  ];

  const { rerender } = render(<ReorderableQueue bookings={initial} />);
  const rinaInput = screen.getByLabelText('Catatan Rina') as HTMLInputElement;
  await user.type(rinaInput, 'Alergi parfum');
  expect(rinaInput.value).toBe('Alergi parfum');

  rerender(
    <ReorderableQueue
      bookings={[
        { bookingId: 'BK-200', customerName: 'VIP Baru' },
        ...initial,
      ]}
    />,
  );

  expect((screen.getByLabelText('Catatan VIP Baru') as HTMLInputElement).value).toBe('');
  expect((screen.getByLabelText('Catatan Rina') as HTMLInputElement).value).toBe('Alergi parfum');
});
