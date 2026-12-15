// File: src/use-schedule-facade.ts
import { useState } from 'react';

export interface ScheduleSlot {
  id: string;
  time: string;
  priceRupiah: number;
}

export function useScheduleFacade(initial: readonly ScheduleSlot[]) {
  const [slots, setSlots] = useState(initial);
  const [prevSlots, setPrevSlots] = useState<readonly ScheduleSlot[] | null>(null);
  const [discountPercent, setDiscountPercent] = useState(0);

  const viewSlots = slots.map((s) => ({
    ...s,
    finalRupiah: s.priceRupiah - Math.round((s.priceRupiah * discountPercent) / 100),
  }));

  function moveSlot(id: string, nextTime: string) {
    setPrevSlots(slots);
    setSlots((curr) => curr.map((s) => (s.id === id ? { ...s, time: nextTime } : s)));
  }

  function undoLastMove() {
    if (!prevSlots) return;
    setSlots(prevSlots);
    setPrevSlots(null);
  }

  return { viewSlots, discountPercent, setDiscountPercent, moveSlot, undoLastMove };
}
