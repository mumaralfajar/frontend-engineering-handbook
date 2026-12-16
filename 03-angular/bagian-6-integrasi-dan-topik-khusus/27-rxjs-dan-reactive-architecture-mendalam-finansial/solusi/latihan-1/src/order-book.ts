// File: src/order-book.ts
export interface OrderDelta {
  readonly pair: string;
  readonly bidVolume: number;
  readonly askVolume: number;
}

export function aggregateOrderBook(
  deltas: readonly OrderDelta[]
): Record<string, { readonly bidVolume: number; readonly askVolume: number }> {
  return deltas.reduce<Record<string, { bidVolume: number; askVolume: number }>>(
    (acc, d) => {
      const prev = acc[d.pair] ?? { bidVolume: 0, askVolume: 0 };
      return {
        ...acc,
        [d.pair]: {
          bidVolume: prev.bidVolume + d.bidVolume,
          askVolume: prev.askVolume + d.askVolume,
        },
      };
    },
    {}
  );
}
