// File: src/burst-batcher.ts
import { type Observable, bufferTime, filter } from 'rxjs';

export function batchBurstStream<T>(
  source$: Observable<T>,
  windowMs = 100
): Observable<T[]> {
  return source$.pipe(
    bufferTime(windowMs),
    filter((items) => items.length > 0)
  );
}
