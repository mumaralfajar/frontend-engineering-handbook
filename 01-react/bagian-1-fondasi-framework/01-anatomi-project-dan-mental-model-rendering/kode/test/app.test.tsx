// File: test/app.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import { isValidElement, StrictMode } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { App, DEFAULT_SERVICES } from '../src/app.tsx';
import { formatRupiah, formatSlotTime } from '../src/domain/booking.ts';

afterEach(() => {
  cleanup();
});

describe('Modul 01 React · Anatomi Vite 8 + React 19 + StrictMode', () => {
  it('merakit JSX menjadi ReactElement tree murni tanpa side effect', () => {
    const element = <App tenantDomain="klinik-sehat.antrerapi.test" />;
    expect(isValidElement(element)).toBe(true);
    expect(element.type).toBe(App);
    expect(element.props).toMatchObject({ tenantDomain: 'klinik-sehat.antrerapi.test' });
  });

  it('me-render konsol AntreRapi di dalam StrictMode dengan hasil deterministik', () => {
    render(
      <StrictMode>
        <App services={DEFAULT_SERVICES} timeZone="Asia/Makassar" openedAtUtc="2026-06-10T02:00:00Z" />
      </StrictMode>,
    );

    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('salon-melati.antrerapi.test');
    expect(screen.getByText(/10[.:]00 WITA/)).toBeTruthy();
    expect(screen.getByTestId('capacity-summary').textContent).toContain('2 layanan · 5 staf');
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
  });

  it('menjaga integer IDR bebas floating-point dan zona waktu Indonesia', () => {
    expect(formatRupiah(175_000)).toMatch(/Rp\s*175\.000/);
    expect(() => formatRupiah(1250.5)).toThrow(RangeError);
    expect(formatSlotTime('2026-06-10T02:00:00Z', 'Asia/Jakarta')).toMatch(/09[.:]00 WIB/);
  });
});
