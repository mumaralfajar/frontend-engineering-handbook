// File: test/booking-summary.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { BookingSummary } from '../src/booking-summary.tsx';

afterEach(() => {
  cleanup();
});

test('BookingSummary menghitung total IDR sebagai derived state langsung tanpa render tertinggal', () => {
  const { rerender } = render(
    <BookingSummary items={[{ id: '1', name: 'Potong', priceIdr: 80_000 }]} />,
  );
  expect(screen.getByTestId('item-count').textContent).toBe('1 layanan dipilih');
  expect(screen.getByTestId('total-idr').textContent).toMatch(/Rp\s*80\.000/);

  rerender(
    <BookingSummary
      items={[
        { id: '1', name: 'Potong', priceIdr: 80_000 },
        { id: '2', name: 'Spa', priceIdr: 120_000 },
      ]}
    />,
  );
  expect(screen.getByTestId('item-count').textContent).toBe('2 layanan dipilih');
  expect(screen.getByTestId('total-idr').textContent).toMatch(/Rp\s*200\.000/);
});
