// File: src/snap-grid.ts
export function snapSlotOffsetMinutes(deltaPx: number, pxPerQuarterHour = 20): number {
  const quarters = Math.round(deltaPx / pxPerQuarterHour);
  return quarters * 15;
}
