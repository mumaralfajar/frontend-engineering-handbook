// File: src/app/libs/transfer/feature/transfer-panel.component.ts
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { AmountBadgeComponent } from '../../shared/ui/amount-badge.component';
import { TransferQueueService } from '../data-access/transfer-queue.service';

@Component({
  selector: 'fc-transfer-panel',
  imports: [AmountBadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section data-testid="transfer-panel">
      <h2>Antrean Transfer Modular</h2>
      @for (item of queue.items(); track item.id) {
        <div>
          <span>{{ item.id }}</span> ·
          <fc-amount-badge [amountIdr]="item.amountIdr" />
        </div>
      }
    </section>
  `,
})
export class TransferPanelComponent {
  readonly queue = inject(TransferQueueService);
}
