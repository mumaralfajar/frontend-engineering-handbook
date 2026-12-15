// File: src/mocks/queue-handlers.ts
import { http, HttpResponse } from 'msw';
import { API_BASE_URL } from '../api/queue-api.ts';
import type { QueueItem } from '../hooks/use-booking-filter.ts';

const INITIAL_QUEUE: readonly QueueItem[] = [
  {
    id: 'AR-101',
    customerName: 'Ayu Lestari',
    serviceName: 'Potong & Cuci Premium',
    totalRupiah: 155000,
    status: 'MENUNGGU',
  },
  {
    id: 'AR-102',
    customerName: 'Budi Santoso',
    serviceName: 'Creambath Aromaterapi',
    totalRupiah: 185000,
    status: 'MENUNGGU',
  },
];

let queueDb: QueueItem[] = INITIAL_QUEUE.map((row) => ({ ...row }));

export function resetQueueDb(): void {
  queueDb = INITIAL_QUEUE.map((row) => ({ ...row }));
}

export const queueHandlers = [
  http.options('https://api.antrerapi.test/*', () =>
    new HttpResponse(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
      },
    }),
  ),

  http.get(`${API_BASE_URL}/queue`, () => HttpResponse.json({ items: queueDb })),

  http.post(`${API_BASE_URL}/queue/:id/checkin`, ({ params }) => {
    const id = String(params['id'] ?? '');
    if (id === 'AR-102') {
      return HttpResponse.json(
        {
          type: 'https://antrerapi.test/errors/slot-conflict',
          title: 'Slot sudah terisi',
          status: 409,
          detail: '409 Konflik: slot AR-102 sudah terisi.',
        },
        { status: 409, headers: { 'Content-Type': 'application/problem+json' } },
      );
    }

    const found = queueDb.find((row) => row.id === id);
    if (found) {
      found.status = 'CHECKIN';
    }
    return HttpResponse.json({ id, status: 'CHECKIN' });
  }),
];
