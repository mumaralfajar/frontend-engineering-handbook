// File: src/app/libs/approval/feature/approval-grid.component.ts
import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal,
} from '@angular/core';
import { FincoreBadgeComponent } from '../../shared/ui/fincore-badge.component';
import { ApprovalWorkflowService } from '../data-access/approval-workflow.service';

@Component({
  selector: 'fc-approval-grid',
  standalone: true,
  imports: [FincoreBadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section
      role="grid"
      tabindex="0"
      aria-label="Data Grid Persetujuan Multi-Tahap FinCore"
      (keydown)="onKeydown($event)"
    >
      @for (item of workflow.items(); track item.cifId; let idx = $index) {
        <div role="row" [attr.aria-selected]="selectedIndex() === idx">
          <span role="gridcell">{{ item.cifId }}</span>
          <span role="gridcell">{{ item.customerName }}</span>
          <span role="gridcell">{{ item.amountIdr }}</span>
          <span role="gridcell">
            <fc-status-badge
              [label]="item.stage"
              [tone]="item.stage === 'verified_final' ? 'ok' : 'warn'"
            />
          </span>
        </div>
      }
    </section>
  `,
})
export class ApprovalGridComponent {
  readonly workflow = inject(ApprovalWorkflowService);
  readonly selectedIndex = signal(0);

  onKeydown(event: KeyboardEvent): void {
    const max = this.workflow.items().length - 1;
    if (max < 0) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      this.selectedIndex.update((i) => Math.min(max, i + 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      this.selectedIndex.update((i) => Math.max(0, i - 1));
    }
  }
}
