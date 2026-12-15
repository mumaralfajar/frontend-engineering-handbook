// File: src/demo.ts
import { mapOrderDtoToDomain, type OrderWireDto } from './order-acl.ts';
import { parseErrorResponse } from './problem-details.ts';
import { createApiContractServer } from './rest-mock-server.ts';

const server = createApiContractServer();
await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));

try {
  const addr = server.address();
  if (typeof addr !== 'object' || addr === null) {
    throw new Error('Alamat server tidak tersedia.');
  }
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  const pageRes = await fetch(`${baseUrl}/orders?limit=2`);
  if (!pageRes.ok) {
    throw await parseErrorResponse(pageRes);
  }
  const pageJson = (await pageRes.json()) as { items: OrderWireDto[]; next_cursor: string | null };
  const mapped = pageJson.items.map((dto) => mapOrderDtoToDomain(dto, 'Asia/Jakarta'));
  console.log('Halaman 1 (WIB):', mapped);

  const errRes = await fetch(`${baseUrl}/orders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Idempotency-Key': 'demo-422' },
    body: JSON.stringify({ customer_name: 'A', total_idr: -50 }),
  });
  const problemErr = await parseErrorResponse(errRes);
  console.log('RFC 9457 error:', problemErr.problem);
} finally {
  server.closeAllConnections?.();
  await new Promise<void>((resolve) => server.close(() => resolve()));
}
