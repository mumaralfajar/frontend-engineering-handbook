// File: src/app/shared/enterprise-grid.component.ts
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  signal,
} from '@angular/core';

export interface EnterpriseGridRow {
  readonly cifId: string;
  readonly customerName: string;
  readonly amountIdr: number;
  readonly stage: string;
}

@Component({
  selector: 'fc-enterprise-grid',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      role="grid"
      tabindex="0"
      aria-label="Antrean Persetujuan FinCore"
      (keydown)="onKeydown($event)"
    >
      @for (row of sortedRows(); track row.cifId; let idx = $index) {
        <div
          role="row"
          [attr.aria-selected]="selectedIndex() === idx"
          [attr.data-cif]="row.cifId"
        >
          <span role="gridcell" data-pinned="true">{{ row.cifId }}</span>
          <span role="gridcell">{{ row.customerName }}</span>
          <span role="gridcell">{{ row.amountIdr }}</span>
          <span role="gridcell">{{ row.stage }}</span>
        </div>
      }
    </div>
  `,
})
export class EnterpriseGridComponent {
  readonly rows = input.required<readonly EnterpriseGridRow[]>();
  readonly sortDir = signal<'asc' | 'desc'>('asc');
  readonly selectedIndex = signal(0);

  readonly sortedRows = computed(() => {
    const dir = this.sortDir();
    return [...this.rows()].sort((a, b) =>
      dir === 'asc' ? a.amountIdr - b.amountIdr : b.amountIdr - a.amountIdr
    );
  });

  onKeydown(event: KeyboardEvent): void {
    const max = this.sortedRows().length - 1;
    if (max < 0) return;
    if (event.key === 'ArrowDown') {
      this.selectedIndex.update((i) => Math.min(max, i + 1));
    } else if (event.key === 'ArrowUp') {
      this.selectedIndex.update((i) => Math.max(0, i - 1));
    }
  }
}
