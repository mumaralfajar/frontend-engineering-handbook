// File: test/api-contract.test.ts
import assert from 'node:assert/strict';
import test from 'node:test';
import { formatUtcToIndonesiaZone, mapOrderDtoToDomain, type OrderWireDto } from '../src/order-acl.ts';
import { parseErrorResponse } from '../src/problem-details.ts';
import { createApiContractServer } from '../src/rest-mock-server.ts';

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

test('mapOrderDtoToDomain mengubah wire DTO snake_case ke domain model camelCase dan UTC -> WIB/WITA/WIT', () => {
  const dto: OrderWireDto = {
    order_id: 'ORD-0099',
    customer_name: '  Siti Rahma  ',
    total_idr: 350_000,
    created_at_utc: '2026-05-01T02:00:00Z',
    status: 'paid',
  };

  const wib = mapOrderDtoToDomain(dto, 'Asia/Jakarta');
  const wit = mapOrderDtoToDomain(dto, 'Asia/Jayapura');

  assert.equal(wib.orderId, 'ORD-0099');
  assert.equal(wib.customerName, 'Siti Rahma');
  assert.match(wib.formattedTotalIdr, /Rp\s*350\.000/);
  assert.match(wib.createdAtLocal, /WIB$/);
  assert.match(wit.createdAtLocal, /WIT$/);
  assert.notEqual(wib.createdAtLocal, wit.createdAtLocal);
  assert.throws(() => formatUtcToIndonesiaZone('bukan-tanggal'), RangeError);
});

test('parseErrorResponse mem-parse RFC 9457 application/problem+json serta fallback HTML 502', async () => {
  const rfcRes = new Response(
    JSON.stringify({
      type: 'https://nusamarket.test/problems/validation',
      title: 'Validasi Gagal',
      status: 422,
      detail: 'Field wajib valid',
      errors: [{ field: 'total_idr', message: 'Harus > 0' }],
    }),
    { status: 422, headers: { 'Content-Type': 'application/problem+json' } },
  );
  const err = await parseErrorResponse(rfcRes);
  assert.equal(err.problem.status, 422);
  assert.equal(err.problem.errors?.[0]?.field, 'total_idr');

  const html502 = new Response('<html><body>502 Bad Gateway</body></html>', {
    status: 502,
    statusText: 'Bad Gateway',
    headers: { 'Content-Type': 'text/html' },
  });
  const gatewayErr = await parseErrorResponse(html502);
  assert.equal(gatewayErr.problem.status, 502);
  assert.equal(gatewayErr.problem.type, 'about:blank');
});

test('REST mock server mendukung cursor pagination, Idempotency-Key replay/conflict, RFC 9457, dan CORS', async (t) => {
  const server = createApiContractServer({ allowedOrigins: ['https://nusamarket.test'] });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(
    () =>
      new Promise<void>((resolve) => {
        server.closeAllConnections?.();
        server.close(() => resolve());
      }),
  );

  const addr = server.address();
  assert.ok(typeof addr === 'object' && addr !== null);
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  // 1. CORS allowlist & Vary: Origin
  const allowedPreflight = await fetch(`${baseUrl}/orders`, {
    method: 'OPTIONS',
    headers: { Origin: 'https://nusamarket.test' },
  });
  await allowedPreflight.text();
  assert.equal(allowedPreflight.status, 204);
  assert.equal(allowedPreflight.headers.get('access-control-allow-origin'), 'https://nusamarket.test');
  assert.match(allowedPreflight.headers.get('vary') ?? '', /Origin/i);

  const blockedCors = await fetch(`${baseUrl}/orders?limit=2`, {
    headers: { Origin: 'https://attacker.test' },
  });
  const p1Raw: unknown = await blockedCors.json();
  assert.equal(blockedCors.headers.get('access-control-allow-origin'), null);
  assert.ok(isPlainObject(p1Raw) && Array.isArray(p1Raw.items));
  assert.equal(p1Raw.items.length, 2);
  assert.equal(typeof p1Raw.next_cursor, 'string');

  // 2. Cursor halaman ke-2
  const p2Res = await fetch(`${baseUrl}/orders?limit=2&cursor=${encodeURIComponent(String(p1Raw.next_cursor))}`);
  const p2Raw: unknown = await p2Res.json();
  assert.ok(isPlainObject(p2Raw) && Array.isArray(p2Raw.items));
  assert.equal(p2Raw.items.length, 1);
  assert.equal(p2Raw.next_cursor, null);

  // 3. Idempotency replay & 409 conflict
  const firstPost = await fetch(`${baseUrl}/orders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Idempotency-Key': 'idem-key-101' },
    body: JSON.stringify({ customer_name: 'Dewi Lestari', total_idr: 120_000 }),
  });
  assert.equal(firstPost.status, 201);
  const firstOrder: unknown = await firstPost.json();

  const replayPost = await fetch(`${baseUrl}/orders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Idempotency-Key': 'idem-key-101' },
    body: JSON.stringify({ customer_name: 'Dewi Lestari', total_idr: 120_000 }),
  });
  assert.equal(replayPost.status, 201);
  assert.equal(replayPost.headers.get('x-idempotent-replayed'), 'true');
  assert.deepEqual(await replayPost.json(), firstOrder);

  const conflictPost = await fetch(`${baseUrl}/orders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Idempotency-Key': 'idem-key-101' },
    body: JSON.stringify({ customer_name: 'Dewi Lestari', total_idr: 999_000 }),
  });
  const conflictErr = await parseErrorResponse(conflictPost);
  assert.equal(conflictErr.problem.status, 409);

  // 4. Validasi 422 Problem Details
  const invalidPost = await fetch(`${baseUrl}/orders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Idempotency-Key': 'idem-bad-1' },
    body: JSON.stringify({ customer_name: 'X', total_idr: -5 }),
  });
  const valErr = await parseErrorResponse(invalidPost);
  assert.equal(valErr.problem.status, 422);
  assert.equal(valErr.problem.errors?.length, 2);
});
