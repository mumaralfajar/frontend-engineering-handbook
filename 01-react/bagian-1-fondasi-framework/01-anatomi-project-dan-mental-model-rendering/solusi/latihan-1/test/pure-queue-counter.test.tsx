// File: test/pure-queue-counter.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, expect, test } from 'vitest';
import { PureQueueCounter } from '../src/pure-queue-counter.tsx';

afterEach(() => {
  cleanup();
});

test('PureQueueCounter tetap menghasilkan angka dan nomor antrean akurat di dalam StrictMode', () => {
  const items = [
    { id: 'Q-1', customerName: 'Siti Rahma', waiting: true },
    { id: 'Q-2', customerName: 'Budi Santoso', waiting: false },
    { id: 'Q-3', customerName: 'Adi Pratama', waiting: true },
  ];

  render(
    <StrictMode>
      <PureQueueCounter outletName="Salon Melati" items={items} />
    </StrictMode>,
  );

  expect(screen.getByTestId('waiting-count').textContent).toBe('Menunggu: 2');
  expect(screen.getAllByRole('listitem').map((el) => el.textContent)).toEqual([
    '#1 · Siti Rahma',
    '#2 · Budi Santoso',
    '#3 · Adi Pratama',
  ]);
});
