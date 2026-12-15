// File: test/design-patterns.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { App } from '../src/app.tsx';
import { adaptBookingDtoToDomain } from '../src/domain/booking-adapter.ts';
import { getPricingStrategy } from '../src/domain/pricing-strategy.ts';

afterEach(() => {
  cleanup();
});

describe('Modul 19 · Design Patterns (Adapter, Strategy, Command, Facade)', () => {
  it('Adapter memetakan DTO snake_case ke domain dan me-mask nomor telepon (BR-05)', () => {
    const model = adaptBookingDtoToDomain({
      booking_id: 'AR-999',
      customer_name: 'Sari Dewi',
      customer_phone: '081234568901',
      slot_time: '09:00',
      total_idr: 150000,
    });
    expect(model).toEqual({
      id: 'AR-999',
      customerName: 'Sari Dewi',
      maskedPhone: '0812-****-8901',
      slotTime: '09:00',
      baseRupiah: 150000,
    });
  });

  it('Strategy menghitung tarif integer IDR tanpa floating-point drift (BR-02)', () => {
    expect(getPricingStrategy('regular').calculateTotalRupiah(160000)).toBe(160000);
    expect(getPricingStrategy('member').calculateTotalRupiah(160000)).toBe(136000);
    expect(getPricingStrategy('happy-hour').calculateTotalRupiah(160000)).toBe(135000);
  });

  it('Facade + Command mendukung pindah jadwal dengan Undo/Redo dan ganti strategi tarif', async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(screen.getByTestId('slot-AR-101').textContent).toBe('10:00');
    await user.click(screen.getByRole('button', { name: 'Geser AR-101 ke 14:00' }));
    expect(screen.getByTestId('slot-AR-101').textContent).toBe('14:00');

    await user.click(screen.getByRole('button', { name: 'Undo' }));
    expect(screen.getByTestId('slot-AR-101').textContent).toBe('10:00');

    await user.click(screen.getByRole('button', { name: 'Redo' }));
    expect(screen.getByTestId('slot-AR-101').textContent).toBe('14:00');

    await user.selectOptions(screen.getByLabelText('Strategi tarif:'), 'member');
    expect(screen.getByTestId('price-AR-101').textContent).toContain('136.000');
  });
});
