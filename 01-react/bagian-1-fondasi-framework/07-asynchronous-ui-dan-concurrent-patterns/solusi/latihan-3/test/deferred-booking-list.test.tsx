// File: test/deferred-booking-list.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { DeferredBookingList } from '../src/deferred-booking-list.tsx';

afterEach(() => {
  cleanup();
});

describe('Latihan 3 · DeferredBookingList', () => {
  it('menyaring 500 antrean dengan useDeferredValue', async () => {
    const user = userEvent.setup();
    render(<DeferredBookingList />);

    await user.type(screen.getByLabelText('Cari dari 500 antrean'), 'Nadia Kusuma');
    expect(await screen.findByText('BK-043 — Nadia Kusuma')).toBeTruthy();
  });
});
