// File: test/use-online-status.test.tsx
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { useOnlineStatus } from '../src/use-online-status.ts';

afterEach(() => {
  cleanup();
});

function StatusProbe() {
  const online = useOnlineStatus();
  return <span data-testid="probe">{online ? 'ONLINE' : 'OFFLINE'}</span>;
}

test('useOnlineStatus melacak event browser online dan offline tanpa tearing', () => {
  const descriptor = Object.getOwnPropertyDescriptor(window.navigator, 'onLine');
  try {
    Object.defineProperty(window.navigator, 'onLine', { configurable: true, get: () => true });
    render(<StatusProbe />);
    expect(screen.getByTestId('probe').textContent).toBe('ONLINE');

    Object.defineProperty(window.navigator, 'onLine', { configurable: true, get: () => false });
    act(() => {
      window.dispatchEvent(new Event('offline'));
    });
    expect(screen.getByTestId('probe').textContent).toBe('OFFLINE');
  } finally {
    if (descriptor !== undefined) {
      Object.defineProperty(window.navigator, 'onLine', descriptor);
    }
  }
});
