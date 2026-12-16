// File: src/app/app.component.ts
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { Subject, exhaustMap, switchMap } from 'rxjs';
import { CifSearchService } from './cif-search.service';

@Component({
  selector: 'fc-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main>
      <h1>FinCore Pencarian CIF &amp; Submit Anti-Double-Submit</h1>
      <p data-testid="search-results">Hasil: {{ searchResults().join(', ') || 'Kosong' }}</p>
      <p data-testid="submit-count">Total submit sukses: {{ submittedIds().length }}</p>
      <button type="button" (click)="triggerSubmit('IDEM-01')">Kirim Transfer</button>
    </main>
  `,
})
export class AppComponent {
  private readonly service = inject(CifSearchService);
  private readonly destroyRef = inject(DestroyRef);

  readonly query$ = new Subject<string>();
  readonly submit$ = new Subject<string>();
  readonly submittedIds = signal<string[]>([]);

  readonly searchResults = toSignal(
    this.query$.pipe(switchMap((q) => this.service.searchCif(q))),
    { initialValue: [] as string[] }
  );

  constructor() {
    this.submit$
      .pipe(
        exhaustMap((key) => this.service.submitTransfer(key)),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((trxId) => {
        this.submittedIds.update((list) => [...list, trxId]);
      });
  }

  onSearch(query: string): void {
    this.query$.next(query);
  }

  triggerSubmit(idempotencyKey: string): void {
    this.submit$.next(idempotencyKey);
  }
}
