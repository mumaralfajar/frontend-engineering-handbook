// File: src/app/app.component.ts
import { ScrollingModule } from '@angular/cdk/scrolling';
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { AuditSummaryPanelComponent } from './audit-summary-panel.component';

export interface LedgerRow {
  readonly id: string;
  readonly amountIdr: number;
}

@Component({
  selector: 'fc-root',
  imports: [ScrollingModule, AuditSummaryPanelComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main>
      <h1>FinCore M12 · &#64;defer &amp; CDK Virtual Scrolling</h1>

      <button type="button" #loadTrigger>Tampilkan Analitik Risiko</button>

      @defer (on interaction(loadTrigger)) {
        <fc-audit-summary-panel [totalRows]="rows().length" />
      } @placeholder {
        <p data-testid="audit-placeholder">
          Panel analitik ditunda hingga interaksi operator.
        </p>
      } @loading (minimum 100ms) {
        <p data-testid="audit-loading">Memuat panel analitik...</p>
      }

      <cdk-virtual-scroll-viewport itemSize="40" class="fc-viewport">
        <div
          *cdkVirtualFor="let row of rows(); trackBy: trackById"
          class="fc-row"
          data-testid="virtual-row"
        >
          {{ row.id }} · Rp {{ row.amountIdr }}
        </div>
      </cdk-virtual-scroll-viewport>
    </main>
  `,
})
export class AppComponent {
  readonly rows = signal<readonly LedgerRow[]>(
    Array.from({ length: 5000 }, (_, i) => ({
      id: `MUT-${i + 1}`,
      amountIdr: (i + 1) * 10000,
    }))
  );

  trackById(_index: number, item: LedgerRow): string {
    return item.id;
  }
}
