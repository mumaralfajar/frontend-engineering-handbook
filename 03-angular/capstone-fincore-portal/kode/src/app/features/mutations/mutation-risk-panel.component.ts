// File: src/app/features/mutations/mutation-risk-panel.component.ts
import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'fc-mutation-risk-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <aside data-testid="risk-panel">
      <h3>Panel Risiko Antrean (Lazy via &#64;defer)</h3>
      <p>Total nominal pending: Rp {{ pendingTotalIdr() }}</p>
    </aside>
  `,
})
export class MutationRiskPanelComponent {
  readonly pendingTotalIdr = input.required<number>();
}
