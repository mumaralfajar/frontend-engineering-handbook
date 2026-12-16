// File: src/app/customer-detail.component.ts
import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'fc-customer-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section>
      <h2 data-testid="cif-heading">Detail CIF: {{ cif() }}</h2>
      <p data-testid="resolved-tier">Tier Nasabah: {{ tier() }}</p>
    </section>
  `,
})
export class CustomerDetailComponent {
  readonly cif = input.required<string>();
  readonly tier = input<string>('PRIORITAS');
}
