// File: test/outlet-header.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { OutletHeader } from '../src/outlet-header.tsx';

afterEach(() => {
  cleanup();
});

test('OutletHeader menampilkan domain tenant, IDR integer, dan jam WIT', () => {
  render(
    <OutletHeader
      tenantSlug="klinik-sehat"
      outletName="Klinik Sehat Sentosa"
      depositMinimumIdr={50_000}
      openAtUtc="2026-06-10T01:00:00Z"
      timeZone="Asia/Jayapura"
    />,
  );

  expect(screen.getByRole('banner').getAttribute('data-tenant-domain')).toBe('klinik-sehat.antrerapi.test');
  expect(screen.getByText(/10[.:]00 WIT/)).toBeTruthy();
  expect(screen.getByTestId('dp-label').textContent).toMatch(/Rp\s*50\.000/);

  expect(() =>
    render(
      <OutletHeader
        tenantSlug="salon-melati"
        outletName="Salon Melati"
        depositMinimumIdr={50.5}
        openAtUtc="2026-06-10T01:00:00Z"
        timeZone="Asia/Jakarta"
      />,
    ),
  ).toThrow(RangeError);
});
