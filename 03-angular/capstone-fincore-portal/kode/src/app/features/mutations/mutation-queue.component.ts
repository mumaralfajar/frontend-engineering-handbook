// File: src/app/features/mutations/mutation-queue.component.ts
import { A11yModule } from '@angular/cdk/a11y';
import { httpResource } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  effect,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import {
  type CoreMutationDto,
  type FinCoreMutationDomain,
  mapMutationDtoToDomain,
} from '../../core/fincore-http.interceptor';
import { LiveMutationService } from '../../core/live-mutation.service';
import { FinCorePortalStore } from '../../store/fincore-portal.store';
import { MutationRiskPanelComponent } from './mutation-risk-panel.component';

@Component({
  selector: 'fc-mutation-queue',
  imports: [A11yModule, MatButtonModule, MutationRiskPanelComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section>
      <h2>Antrean Mutasi Live FinCore (Milestone M2)</h2>
      <p data-testid="pending-count">
        Menunggu otorisasi: {{ store.pendingCount() }}
      </p>
      <p data-testid="batch-ingest">
        Batch masuk: {{ store.batchIngestCount() }}
      </p>

      @if (store.lastError(); as err) {
        <p role="alert" data-testid="store-error">{{ err }}</p>
      }

      @for (item of store.mutations(); track item.id) {
        <div data-testid="mutation-row">
          <span>{{ item.id }} · Rp {{ item.amountIdr }} · {{ item.status }}</span>
          @if (item.status === 'pending') {
            <button
              mat-flat-button
              type="button"
              (click)="openConfirm(item.id)"
            >
              Otorisasi {{ item.id }}
            </button>
          }
        </div>
      }

      @if (confirmingTxId(); as txId) {
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="m2-confirm-title"
          cdkTrapFocus
        >
          <h3 id="m2-confirm-title">Konfirmasi Otorisasi {{ txId }}</h3>
          <button mat-flat-button type="button" (click)="confirmApprove(txId)">
            Setujui Mutasi
          </button>
          <button
            mat-stroked-button
            type="button"
            (click)="confirmingTxId.set(null)"
          >
            Tutup
          </button>
        </div>
      }

      <button type="button" #riskTrigger>Lihat Panel Risiko</button>
      @defer (on interaction(riskTrigger)) {
        <fc-mutation-risk-panel [pendingTotalIdr]="store.totalPendingIdr()" />
      } @placeholder {
        <p data-testid="risk-placeholder">Panel risiko ditunda.</p>
      }
    </section>
  `,
})
export class MutationQueueComponent {
  readonly store = inject(FinCorePortalStore);
  private readonly liveStream = inject(LiveMutationService);
  private readonly destroyRef = inject(DestroyRef);

  readonly confirmingTxId = signal<string | null>(null);
  readonly snapshotResource = httpResource<FinCoreMutationDomain[]>(
    () => '/api/v1/mutations/snapshot',
    {
      defaultValue: [],
      parse: (raw) => (raw as CoreMutationDto[]).map(mapMutationDtoToDomain),
    }
  );

  constructor() {
    effect(() => {
      if (this.snapshotResource.hasValue()) {
        const rows = this.snapshotResource.value();
        if (rows.length > 0 && this.store.mutations().length === 0) {
          this.store.setInitialSnapshot(rows);
        }
      }
    });

    this.liveStream
      .throttledBatches(100)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((batch) => {
        this.store.ingestMutationBatch(batch);
      });
  }

  openConfirm(txId: string): void {
    this.confirmingTxId.set(txId);
  }

  confirmApprove(txId: string): void {
    this.store.approveMutation(txId, 'CHK-M2-01');
    this.confirmingTxId.set(null);
  }
}
