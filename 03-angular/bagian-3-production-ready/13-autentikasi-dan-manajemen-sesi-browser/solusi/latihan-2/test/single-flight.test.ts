// File: test/single-flight.test.ts
import { describe, expect, it } from 'vitest';
import { createSingleFlightRunner } from '../src/single-flight.js';

describe('Latihan 2 · Single-Flight Refresh Coordinator', () => {
  it('hanya mengeksekusi fn satu kali untuk panggilan paralel', async () => {
    let calls = 0;
    const run = createSingleFlightRunner(async () => {
      calls += 1;
      return `token-${calls}`;
    });
    const [a, b, c] = await Promise.all([run(), run(), run()]);
    expect(calls).toBe(1);
    expect([a, b, c]).toEqual(['token-1', 'token-1', 'token-1']);
  });
});
