// File: test/tenant-schedule-tabs.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { TenantScheduleTabs } from '../src/tenant-schedule-tabs.tsx';

afterEach(() => {
  cleanup();
});

describe('Latihan 2 · TenantScheduleTabs', () => {
  it('berpindah tab cabang lewat useTransition dan menampilkan jadwal baru', async () => {
    const user = userEvent.setup();
    render(<TenantScheduleTabs />);

    expect(screen.getByText(/Potong & Cuci \(WIB\)/)).toBeTruthy();

    await user.click(screen.getByRole('tab', { name: 'Klinik Sehat (WITA)' }));
    expect(await screen.findByText(/Konsultasi Kulit \(WITA\)/)).toBeTruthy();
  });
});
