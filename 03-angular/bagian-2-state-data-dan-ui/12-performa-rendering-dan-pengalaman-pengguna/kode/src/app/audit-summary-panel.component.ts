// File: src/app/audit-summary-panel.component.ts
import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'fc-audit-summary-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section data-testid="audit-panel">
      <h3>Panel Analitik Risiko Mutasi (Lazy via &#64;defer)</h3>
      <p>Total baris terpantau: {{ totalRows() }}</p>
    </section>
  `,
})
export class AuditSummaryPanelComponent {
  readonly totalRows = input.required<number>();
}
