// File: test/single-flight.test.ts
import { describe, expect, it } from 'vitest';
import { createSingleFlightRefresher } from '../src/single-flight.ts';

describe('Latihan 2 · createSingleFlightRefresher', () => {
  it('menggabungkan 5 panggilan paralel menjadi 1 eksekusi lalu mengizinkan refresh berikutnya setelah selesai', async () => {
    let calls = 0;
    const refresh = createSingleFlightRefresher(async () => {
      calls += 1;
      return `token-${calls}`;
    });

    const batch1 = await Promise.all([refresh(), refresh(), refresh(), refresh(), refresh()]);
    expect(batch1).toEqual(['token-1', 'token-1', 'token-1', 'token-1', 'token-1']);
    expect(calls).toBe(1);

    const next = await refresh();
    expect(next).toBe('token-2');
    expect(calls).toBe(2);
  });
});
