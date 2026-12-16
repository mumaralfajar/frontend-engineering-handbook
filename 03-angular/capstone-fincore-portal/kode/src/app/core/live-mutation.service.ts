// File: src/app/core/live-mutation.service.ts
import { Injectable } from '@angular/core';
import { Observable, Subject, bufferTime, filter } from 'rxjs';
import type { FinCoreMutationDomain } from './fincore-http.interceptor';

@Injectable({ providedIn: 'root' })
export class LiveMutationService {
  private readonly stream$ = new Subject<FinCoreMutationDomain>();

  pushDelta(event: FinCoreMutationDomain): void {
    this.stream$.next(event);
  }

  throttledBatches(windowMs = 100): Observable<FinCoreMutationDomain[]> {
    return this.stream$.pipe(
      bufferTime(windowMs),
      filter((batch) => batch.length > 0)
    );
  }
}
