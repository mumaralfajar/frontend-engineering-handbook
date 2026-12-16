// File: test/switch-search.test.ts
import { Subject, of } from 'rxjs';
import { delay } from 'rxjs/operators';
import { describe, expect, it } from 'vitest';
import { searchWithSwitchMap } from '../src/switch-search';

describe('Latihan 1 — Pencarian switchMap', () => {
  it('membatalkan respons lama saat query baru datang', async () => {
    const query$ = new Subject<string>();
    const results: string[] = [];

    searchWithSwitchMap(query$, (q) =>
      of(q).pipe(delay(q === 'LAMA' ? 60 : 5))
    ).subscribe((v) => results.push(v));

    query$.next('LAMA');
    query$.next('BARU');
    await new Promise((r) => setTimeout(r, 90));
    expect(results).toEqual(['BARU']);
  });
});
