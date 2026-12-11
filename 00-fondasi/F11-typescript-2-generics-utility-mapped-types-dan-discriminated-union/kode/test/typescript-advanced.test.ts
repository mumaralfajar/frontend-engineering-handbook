// File: test/typescript-advanced.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  describeAsyncState,
  transitionAsyncState,
  type AsyncState,
} from '../src/async-state-machine.ts';
import {
  addIdrAmounts,
  applyCustomerPatch,
  createCustomerId,
  createIdrAmount,
  createOrderId,
  formatReceiptLine,
  toCustomerSummary,
  type CustomerRecord,
  type EventHandlerMap,
  type FieldValidationMap,
  type UnwrapPromise,
} from '../src/branded-types.ts';
import {
  createPaginatedResponse,
  errResult,
  getProperty,
  indexBy,
  okResult,
  pluck,
} from '../src/generics-collection.ts';

test('generics-collection mengindeks array dengan constraint keyof secara type-safe', () => {
  const products = [
    { sku: 'A01', name: 'Kopi Arabika', stock: 12 },
    { sku: 'A02', name: 'Matcha Bubuk', stock: 5 },
  ] as const;

  const map = indexBy(products, 'sku');
  assert.equal(map.get('A01')?.name, 'Kopi Arabika');
  assert.deepEqual(pluck(products, 'stock'), [12, 5]);
  assert.equal(getProperty(products[1], 'name'), 'Matcha Bubuk');

  const page = createPaginatedResponse(products, 1, 10, 2);
  assert.equal(page.meta.total, 2);
  assert.equal(okResult('siap').ok, true);
  assert.equal(errResult('gagal').ok, false);
});

test('transitionAsyncState menjaga FSM bebas impossible state dan mempertahankan previousData', () => {
  let state: AsyncState<string> = { status: 'idle' };
  assert.equal(describeAsyncState(state), 'Menunggu inisiasi pengguna');

  state = transitionAsyncState(state, { type: 'FETCH_START' });
  assert.deepEqual(state, { status: 'loading', attempt: 1 });

  state = transitionAsyncState(state, {
    type: 'FETCH_SUCCESS',
    data: 'Snapshot awal',
    updatedAtIso: '2026-05-01T10:00:00Z',
  });
  assert.match(describeAsyncState(state), /Tersinkron/);

  state = transitionAsyncState(state, { type: 'FETCH_START' });
  assert.deepEqual(state, { status: 'loading', attempt: 1, previousData: 'Snapshot awal' });
  assert.match(describeAsyncState(state), /data lama tersaji/);

  state = transitionAsyncState(state, { type: 'FETCH_START' });
  assert.deepEqual(state, { status: 'loading', attempt: 2, previousData: 'Snapshot awal' });

  state = transitionAsyncState(state, {
    type: 'FETCH_ERROR',
    message: 'Gateway timeout',
    retryable: true,
  });
  assert.match(describeAsyncState(state), /boleh coba lagi/);

  state = transitionAsyncState(state, { type: 'RESET' });
  assert.deepEqual(state, { status: 'idle' });
});

test('branded type memvalidasi format domain dan mencegah pencampuran ID maupun float IDR', () => {
  const cid = createCustomerId('CUS-1042');
  const oid = createOrderId('ORD-8891');
  const sum = addIdrAmounts(createIdrAmount(100_000), createIdrAmount(50_000));

  const line = formatReceiptLine(cid, oid, sum);
  assert.match(line, /^CUS-1042 · ORD-8891 · Rp/);
  assert.throws(() => createCustomerId('ORD-8891'), TypeError);
  assert.throws(() => createOrderId('123'), TypeError);
  assert.throws(() => createIdrAmount(99.5), RangeError);
});

test('utility type dan mapped type menghasilkan DTO ringkas, patch parsial, serta EventHandlerMap', async () => {
  async function loadRecord(): Promise<CustomerRecord> {
    return {
      id: createCustomerId('CUS-2001'),
      fullName: 'Siti Rahma',
      email: 'siti@nusamarket.test',
      tier: 'reguler',
      createdAtIso: '2026-05-01T00:00:00Z',
    };
  }

  type LoadedRecord = Awaited<ReturnType<typeof loadRecord>>;
  type UnwrappedLoaded = UnwrapPromise<ReturnType<typeof loadRecord>>;
  const record: LoadedRecord & UnwrappedLoaded = await loadRecord();

  const summary = toCustomerSummary(record);
  assert.deepEqual(summary, {
    id: record.id,
    fullName: 'Siti Rahma',
    tier: 'reguler',
  });

  const updated = applyCustomerPatch(record, { tier: 'prioritas' });
  assert.equal(updated.tier, 'prioritas');
  assert.equal(updated.email, 'siti@nusamarket.test');

  const validMap: FieldValidationMap<typeof summary> = {
    id: true,
    fullName: true,
    tier: true,
  };
  assert.equal(validMap.fullName, true);

  let clickedCount = 0;
  const handlers: EventHandlerMap<{ click: number }> = {
    onClick: (n) => {
      clickedCount += n;
    },
  };
  handlers.onClick?.(2);
  assert.equal(clickedCount, 2);
});
