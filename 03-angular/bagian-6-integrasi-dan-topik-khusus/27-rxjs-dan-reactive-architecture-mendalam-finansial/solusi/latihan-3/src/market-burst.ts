// File: src/market-burst.ts
export interface TimedTick {
  readonly timestampMs: number;
  readonly price: number;
}

export function throttleMarketBurst(
  ticks: readonly TimedTick[],
  windowMs: number
): TimedTick[] {
  const result: TimedTick[] = [];
  let lastAccepted = -Infinity;

  for (const tick of ticks) {
    if (tick.timestampMs - lastAccepted >= windowMs) {
      result.push(tick);
      lastAccepted = tick.timestampMs;
    }
  }
  return result;
}
