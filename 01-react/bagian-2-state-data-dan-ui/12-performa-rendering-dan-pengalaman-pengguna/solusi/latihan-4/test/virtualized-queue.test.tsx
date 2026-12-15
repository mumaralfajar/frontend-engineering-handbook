// File: test/virtualized-queue.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { VirtualizedQueue } from '../src/virtualized-queue.tsx';

afterEach(() => {
  cleanup();
});

describe('Latihan 4 · VirtualizedQueue', () => {
  it('hanya me-render kurang dari 25 node DOM dari 2.000 item', () => {
    const items = Array.from({ length: 2000 }, (_, i) => `Antrean #${i + 1}`);
    render(<VirtualizedQueue items={items} />);

    const rows = screen.getAllByTestId('vq-row');
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.length).toBeLessThan(25);
  });
});
