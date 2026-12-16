// File: test/exhaust-submit.test.ts
import { Subject, of } from 'rxjs';
import { delay } from 'rxjs/operators';
import { describe, expect, it } from 'vitest';
import { submitWithExhaustMap } from '../src/exhaust-submit';

describe('Latihan 2 — Proteksi Double Submit exhaustMap', () => {
  it('mengabaikan klik kedua selama request pertama in-flight', async () => {
    const click$ = new Subject<string>();
    const results: string[] = [];

    submitWithExhaustMap(click$, (k) => of(k).pipe(delay(40))).subscribe((v) =>
      results.push(v)
    );

    click$.next('FIRST');
    click$.next('SECOND');
    await new Promise((r) => setTimeout(r, 70));
    expect(results).toEqual(['FIRST']);
  });
});
