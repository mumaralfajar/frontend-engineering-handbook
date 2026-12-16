// File: src/app/transfers.component.ts
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';

@Component({
  selector: 'fc-transfers-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section>
      <h2 data-testid="transfers-heading">Transfer Internal FinCore</h2>
      <p>Status draft: {{ hasDraft() ? 'Belum disimpan' : 'Bersih' }}</p>
    </section>
  `,
})
export class TransfersComponent {
  readonly hasDraft = signal(false);
}
