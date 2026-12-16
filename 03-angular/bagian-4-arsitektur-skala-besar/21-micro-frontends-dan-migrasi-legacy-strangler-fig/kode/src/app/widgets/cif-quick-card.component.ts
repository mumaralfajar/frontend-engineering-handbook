// File: src/app/widgets/cif-quick-card.component.ts
import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'fc-cif-quick-card-inner',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <article data-testid="cif-quick-card">
      <strong>CIF: {{ cif() }}</strong>
      <span>Status: {{ status() }}</span>
    </article>
  `,
})
export class CifQuickCardComponent {
  readonly cif = input('CIF-000');
  readonly status = input('TERVERIFIKASI');
}
