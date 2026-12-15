// File: src/scheduler/slot-drag-engine.ts
export interface SchedulerSlot {
  readonly id: string;
  readonly patientName: string;
  readonly startMinutes: number;
}

export function snapMinutesToGrid(rawMinutes: number, stepMinutes = 15): number {
  const clamped = Math.max(8 * 60, Math.min(17 * 60, rawMinutes));
  return Math.round(clamped / stepMinutes) * stepMinutes;
}

export function formatMinutesLabel(totalMinutes: number): string {
  const hours = Math.floor(totalMinutes / 60)
    .toString()
    .padStart(2, '0');
  const mins = (totalMinutes % 60).toString().padStart(2, '0');
  return `${hours}:${mins} WIB`;
}

export function shiftSlotMinutes(
  slots: readonly SchedulerSlot[],
  slotId: string,
  deltaMinutes: number,
): readonly SchedulerSlot[] {
  return slots.map((slot) =>
    slot.id === slotId
      ? { ...slot, startMinutes: snapMinutesToGrid(slot.startMinutes + deltaMinutes) }
      : slot,
  );
}
