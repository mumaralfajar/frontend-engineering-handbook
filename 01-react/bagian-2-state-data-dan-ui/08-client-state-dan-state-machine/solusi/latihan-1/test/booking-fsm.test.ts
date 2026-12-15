// File: test/booking-fsm.test.ts
import { describe, expect, it } from 'vitest';
import { bookingFsmReducer, type BookingFsmState } from '../src/booking-fsm.ts';

describe('Latihan 1 · bookingFsmReducer', () => {
  it('menolak SAVE_OK dari idle dan mencegah double-save saat saving', () => {
    const idle: BookingFsmState = { status: 'idle' };
    expect(bookingFsmReducer(idle, { type: 'SAVE_OK', bookingCode: 'AR-9' })).toBe(idle);

    const editing = bookingFsmReducer(idle, { type: 'START', customerName: 'Rina' });
    const saving = bookingFsmReducer(editing, { type: 'SAVE' });
    expect(bookingFsmReducer(saving, { type: 'SAVE' })).toBe(saving);
    expect(bookingFsmReducer(saving, { type: 'SAVE_OK', bookingCode: 'AR-9' })).toEqual({
      status: 'saved',
      bookingCode: 'AR-9',
    });
  });
});
