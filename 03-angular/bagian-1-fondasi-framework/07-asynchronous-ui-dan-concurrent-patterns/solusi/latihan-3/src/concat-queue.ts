// File: src/concat-queue.ts
import { type Observable, concatMap } from 'rxjs';

export function queueWithConcatMap<T>(
  jobs$: Observable<string>,
  runFn: (id: string) => Observable<T>
): Observable<T> {
  return jobs$.pipe(concatMap((id) => runFn(id)));
}
