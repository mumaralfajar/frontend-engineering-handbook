// File: test/queue-badge.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { QueueBadge } from '../src/queue-badge.tsx';

afterEach(() => {
  cleanup();
});

test('QueueBadge tidak membocorkan angka 0 ke DOM ketika pendingCount bernilai 0', () => {
  render(<QueueBadge outletName="Salon Melati" pendingCount={0} />);
  expect(screen.queryByTestId('badge')).toBeNull();
  expect(screen.getByTestId('queue-header').textContent).toBe('Salon Melati');

  cleanup();
  render(<QueueBadge outletName="Salon Melati" pendingCount={4} />);
  expect(screen.getByTestId('badge').textContent).toBe('4 menunggu');
});
