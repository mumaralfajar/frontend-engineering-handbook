// File: src/app/cif-search.service.ts
import { Injectable } from '@angular/core';
import { type Observable, of } from 'rxjs';
import { delay } from 'rxjs/operators';

@Injectable({ providedIn: 'root' })
export class CifSearchService {
  searchCif(query: string): Observable<string[]> {
    const q = query.trim().toUpperCase();
    const results = q ? [`${q}-NASABAH`] : [];
    const latency = q === 'SLOW' ? 80 : 10;
    return of(results).pipe(delay(latency));
  }

  submitTransfer(idempotencyKey: string): Observable<string> {
    return of(`TRX-${idempotencyKey}`).pipe(delay(40));
  }
}
