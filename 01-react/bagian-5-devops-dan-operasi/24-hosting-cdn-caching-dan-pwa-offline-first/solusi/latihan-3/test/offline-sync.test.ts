// File: test/offline-sync.test.ts
import { describe, expect, it } from 'vitest';
import { replayOfflineQueue } from '../src/offline-sync.ts';

describe('Latihan 3 — Sinkronisasi Antrean Check-In Offline Idempoten', () => {
  it('menyimpan item yang gagal agar tetap berada di antrean untuk retry berikutnya', async () => {
    const res = await replayOfflineQueue(
      [
        { bookingId: 'BKG-01', idempotencyKey: 'idem-01' },
        { bookingId: 'BKG-02', idempotencyKey: 'idem-02' },
      ],
      async (item) => item.bookingId === 'BKG-01',
    );

    expect(res.synced).toEqual(['BKG-01']);
    expect(res.remaining).toEqual([{ bookingId: 'BKG-02', idempotencyKey: 'idem-02' }]);
  });
});
