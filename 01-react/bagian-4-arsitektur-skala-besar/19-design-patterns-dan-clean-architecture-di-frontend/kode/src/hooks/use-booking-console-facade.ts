// File: src/hooks/use-booking-console-facade.ts
import { useState } from 'react';
import { adaptBookingDtoToDomain, type BookingDomainModel, type LegacyBookingDto } from '../domain/booking-adapter.ts';
import {
  applyCommand,
  createInitialHistory,
  redoCommand,
  undoCommand,
} from '../domain/command-history.ts';
import { getPricingStrategy, type PricingTier } from '../domain/pricing-strategy.ts';

const INITIAL_DTOS: readonly LegacyBookingDto[] = [
  {
    booking_id: 'AR-101',
    customer_name: 'Ayu Lestari',
    customer_phone: '081234568901',
    slot_time: '10:00',
    total_idr: 160000,
  },
  {
    booking_id: 'AR-102',
    customer_name: 'Budi Santoso',
    customer_phone: '081398765432',
    slot_time: '11:30',
    total_idr: 200000,
  },
];

/**
 * Facade Hook: menyembunyikan kompleksitas Adapter DTO, Strategy tarif,
 * dan Command history (Undo/Redo) di balik satu API bersih untuk komponen UI.
 */
export function useBookingConsoleFacade() {
  const [tier, setTier] = useState<PricingTier>('regular');
  const [history, setHistory] = useState(() =>
    createInitialHistory<readonly BookingDomainModel[]>(INITIAL_DTOS.map(adaptBookingDtoToDomain)),
  );

  const strategy = getPricingStrategy(tier);
  const bookings = history.current.map((item) => ({
    ...item,
    finalRupiah: strategy.calculateTotalRupiah(item.baseRupiah),
  }));

  function rescheduleSlot(bookingId: string, nextSlotTime: string) {
    const prevBooking = history.current.find((b) => b.id === bookingId);
    if (!prevBooking || prevBooking.slotTime === nextSlotTime) return;
    const prevSlotTime = prevBooking.slotTime;

    setHistory((h) =>
      applyCommand(h, {
        label: `Geser ${bookingId} ke ${nextSlotTime}`,
        execute: (rows) =>
          rows.map((r) => (r.id === bookingId ? { ...r, slotTime: nextSlotTime } : r)),
        undo: (rows) =>
          rows.map((r) => (r.id === bookingId ? { ...r, slotTime: prevSlotTime } : r)),
      }),
    );
  }

  return {
    tier,
    setTier,
    strategyLabel: strategy.label,
    bookings,
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
    rescheduleSlot,
    undo: () => setHistory(undoCommand),
    redo: () => setHistory(redoCommand),
  };
}
