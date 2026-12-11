// File: src/demo.ts
import {
  describeAsyncState,
  transitionAsyncState,
  type AsyncState,
} from './async-state-machine.ts';
import {
  addIdrAmounts,
  createCustomerId,
  createIdrAmount,
  createOrderId,
  formatReceiptLine,
} from './branded-types.ts';
import { indexBy, pluck } from './generics-collection.ts';

const customerId = createCustomerId('CUS-1001');
const orderId = createOrderId('ORD-2026');
const total = addIdrAmounts(createIdrAmount(150_000), createIdrAmount(25_000));
console.log('Branded receipt:', formatReceiptLine(customerId, orderId, total));

let state: AsyncState<readonly string[]> = { status: 'idle' };
state = transitionAsyncState(state, { type: 'FETCH_START' });
console.log('State 1:', describeAsyncState(state));
state = transitionAsyncState(state, {
  type: 'FETCH_SUCCESS',
  data: ['Kopi Gayo', 'Matcha'],
  updatedAtIso: '2026-05-01T09:00:00Z',
});
console.log('State 2:', describeAsyncState(state));

const catalog = [
  { sku: 'SKU-1', name: 'Kopi Gayo', priceIdr: 85_000 },
  { sku: 'SKU-2', name: 'Teh Tubruk', priceIdr: 32_000 },
] as const;
const bySku = indexBy(catalog, 'sku');
console.log('Names:', pluck(catalog, 'name'), '| SKU-1:', bySku.get('SKU-1')?.priceIdr);
