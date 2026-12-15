// File: test/countdown-slot.test.tsx
import { act, cleanup, render, screen } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import { CountdownSlot } from '../src/countdown-slot.tsx';

afterEach(() => {
  vi.useRealTimers();
  cleanup();
});

test('CountdownSlot menghitung mundur akurat di dalam StrictMode dengan cleanup interval', () => {
  vi.useFakeTimers();
  render(
    <StrictMode>
      <CountdownSlot initialSeconds={3} />
    </StrictMode>,
  );

  expect(screen.getByTestId('countdown').textContent).toBe('Sisa tahan slot: 3 detik');
  act(() => {
    vi.advanceTimersByTime(2000);
  });
  expect(screen.getByTestId('countdown').textContent).toBe('Sisa tahan slot: 1 detik');

  act(() => {
    vi.advanceTimersByTime(2000);
  });
  expect(screen.getByTestId('countdown').textContent).toBe('Batas tahan slot habis');
});
