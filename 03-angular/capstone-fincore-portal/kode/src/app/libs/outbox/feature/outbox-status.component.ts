// File: src/app/libs/outbox/feature/outbox-status.component.ts
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { FincoreBadgeComponent } from '../../shared/ui/fincore-badge.component';
import { containsSensitivePii } from '../../shared/util/fincore-rules.util';
import { OfflineOutboxService } from '../data-access/offline-outbox.service';

@Component({
  selector: 'fc-outbox-status',
  standalone: true,
  imports: [FincoreBadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section aria-label="Status Antrean Outbox">
      <fc-status-badge
        [label]="'Antrean Outbox: ' + outbox.queue().length"
        [tone]="outbox.queue().length > 0 ? 'offline' : 'ok'"
      />
    </section>
  `,
})
export class OutboxStatusComponent {
  readonly outbox = inject(OfflineOutboxService);

  canQueueSummary(summary: string): boolean {
    return !containsSensitivePii(summary);
  }
}
