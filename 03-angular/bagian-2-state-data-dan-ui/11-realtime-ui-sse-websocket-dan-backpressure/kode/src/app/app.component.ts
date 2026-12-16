// File: src/app/app.component.ts
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MutationStreamService } from './core/mutation-stream.service';
import { MutationFeedStore } from './store/mutation-feed.store';

@Component({
  selector: 'fc-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main>
      <h1>FinCore M11 · Real-time Mutasi &amp; Backpressure</h1>
      <p data-testid="total-count">Total mutasi: {{ feed.totalCount() }}</p>
      <p data-testid="batch-count">Batch update: {{ feed.batchUpdateCount() }}</p>
      <p data-testid="last-seq">Seq terakhir: {{ feed.lastSequenceNo() }}</p>
    </main>
  `,
})
export class AppComponent {
  private readonly stream = inject(MutationStreamService);
  private readonly destroyRef = inject(DestroyRef);
  readonly feed = inject(MutationFeedStore);

  constructor() {
    this.stream
      .batchedStream(100)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((batch) => {
        this.feed.ingestBatch(batch);
      });
  }
}
