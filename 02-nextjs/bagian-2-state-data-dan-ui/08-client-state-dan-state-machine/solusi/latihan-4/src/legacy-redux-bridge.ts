// File: src/legacy-redux-bridge.ts
export interface LegacyHydratePayload {
  readonly __NEXT_REDUX_WRAPPER_HYDRATE__?: {
    readonly cart?: {
      readonly items?: ReadonlyArray<{ id: string; qty: number; priceIdr: number }>;
    };
  };
}

export interface CleanAppRouterCartItem {
  readonly id: string;
  readonly quantity: number;
  readonly priceIdr: number;
}

export function extractInitialCartFromLegacyHydrate(
  payload: LegacyHydratePayload,
): readonly CleanAppRouterCartItem[] {
  const rawItems = payload.__NEXT_REDUX_WRAPPER_HYDRATE__?.cart?.items ?? [];
  return rawItems
    .filter((item) => item.qty > 0 && Number.isInteger(item.priceIdr))
    .map((item) => ({
      id: item.id,
      quantity: item.qty,
      priceIdr: item.priceIdr,
    }));
}
