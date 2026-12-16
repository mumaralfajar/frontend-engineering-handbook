// File: src/app/transfer-approval.component.ts
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { TransferApprovalStore } from './transfer-approval.store';

@Component({
  selector: 'fc-transfer-approval',
  imports: [MatButtonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section>
      <p data-testid="pending-count">Menunggu: {{ store.pendingCount() }}</p>
      @for (item of store.items(); track item.id) {
        <div>
          <span>{{ item.id }} · Rp {{ item.amountIdr }}</span>
          @if (!item.approved) {
            <button
              mat-flat-button
              type="button"
              (click)="store.approve(item.id, 'CHK-15')"
            >
              Setujui {{ item.id }}
            </button>
          }
        </div>
      }
    </section>
  `,
})
export class TransferApprovalComponent {
  readonly store = inject(TransferApprovalStore);
}
