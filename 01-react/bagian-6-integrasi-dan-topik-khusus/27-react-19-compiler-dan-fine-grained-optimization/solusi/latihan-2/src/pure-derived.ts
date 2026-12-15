// File: src/pure-derived.ts
export interface SlotItem {
  readonly id: string;
  readonly active: boolean;
}

export function selectActiveSlotIds(slots: readonly SlotItem[]): readonly string[] {
  return slots.filter((s) => s.active).map((s) => s.id);
}
