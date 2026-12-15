// File: test/modern-booking-banner.test.tsx
import { act } from 'react';
import { afterEach, beforeAll, expect, test } from 'vitest';
import { mountBookingBanner } from '../src/modern-booking-banner.tsx';

let activeRoot: ReturnType<typeof mountBookingBanner> | null = null;

beforeAll(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
});

afterEach(() => {
  if (activeRoot !== null) {
    act(() => {
      activeRoot?.unmount();
    });
    activeRoot = null;
  }
  document.body.innerHTML = '';
});

test('mountBookingBanner memakai createRoot + StrictMode menggantikan ReactDOM.render', () => {
  const host = document.createElement('div');
  document.body.appendChild(host);

  act(() => {
    activeRoot = mountBookingBanner(host, {
      outletName: 'Salon Melati',
      queueAhead: 3,
      estimatedWaitMinutes: 25,
    });
  });

  expect(host.textContent).toContain('Salon Melati');
  expect(host.textContent).toContain('3 antrean di depan Anda (estimasi 25 menit).');
});
