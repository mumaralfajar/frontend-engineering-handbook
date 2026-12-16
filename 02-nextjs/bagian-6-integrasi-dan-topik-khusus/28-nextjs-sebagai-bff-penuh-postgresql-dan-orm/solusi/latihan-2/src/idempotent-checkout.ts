// File: src/idempotent-checkout.ts

export function executeIdempotentCheckout(
  store: Map<string, { orderId: string; total: number }>,
  key: string,
  compute: () => { orderId: string; total: number }
) {
  const existing = store.get(key);
  if (existing) return existing;
  const created = compute();
  store.set(key, created);
  return created;
}
