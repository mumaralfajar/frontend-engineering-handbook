// File: test/concat-queue.test.ts
import { Subject, of } from 'rxjs';
import { delay } from 'rxjs/operators';
import { describe, expect, it } from 'vitest';
import { queueWithConcatMap } from '../src/concat-queue';

describe('Latihan 3 — Antrean Berurutan concatMap', () => {
  it('menjaga urutan job meski job pertama lebih lambat', async () => {
    const jobs$ = new Subject<string>();
    const results: string[] = [];

    queueWithConcatMap(jobs$, (id) =>
      of(id).pipe(delay(id === 'J1' ? 35 : 5))
    ).subscribe((v) => results.push(v));

    jobs$.next('J1');
    jobs$.next('J2');
    await new Promise((r) => setTimeout(r, 70));
    expect(results).toEqual(['J1', 'J2']);
  });
});
