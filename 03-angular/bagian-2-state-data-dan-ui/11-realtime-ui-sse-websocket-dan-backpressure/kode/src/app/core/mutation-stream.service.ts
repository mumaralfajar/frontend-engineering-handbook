// File: src/app/core/mutation-stream.service.ts
import { Injectable } from '@angular/core';
import { Observable, Subject, bufferTime, filter } from 'rxjs';

export interface MutationEvent {
  readonly sequenceNo: number;
  readonly accountNo: string;
  readonly deltaIdr: number;
}

@Injectable({ providedIn: 'root' })
export class MutationStreamService {
  private readonly rawFeed$ = new Subject<MutationEvent>();

  emitEvent(event: MutationEvent): void {
    this.rawFeed$.next(event);
  }

  batchedStream(windowMs = 100): Observable<MutationEvent[]> {
    return this.rawFeed$.pipe(
      bufferTime(windowMs),
      filter((batch) => batch.length > 0)
    );
  }

  computeBackoffDelayMs(attempt: number, baseMs = 500, maxMs = 30000): number {
    return Math.min(maxMs, baseMs * 2 ** Math.max(0, attempt));
  }
}
