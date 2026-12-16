// File: src/exhaust-submit.ts
import { type Observable, exhaustMap } from 'rxjs';

export function submitWithExhaustMap<T>(
  click$: Observable<string>,
  postFn: (idempotencyKey: string) => Observable<T>
): Observable<T> {
  return click$.pipe(exhaustMap((key) => postFn(key)));
}
