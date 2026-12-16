// File: src/app/features/cif-detail/cif-detail.component.ts
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
} from '@angular/core';
import { CustomerDirectoryService } from '../../core/fincore.tokens';
import { MaskNikPipe } from '../../shared/mask-nik.pipe';

@Component({
  selector: 'fc-cif-detail',
  imports: [MaskNikPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section>
      <h2 data-testid="detail-heading">Detail Rekening {{ cif() }}</h2>
      @if (record(); as cust) {
        <p>{{ cust.fullName }} — NIK: {{ cust.nik | maskNik }}</p>
        <p>Rekening: {{ cust.accountNo }} · Saldo: Rp {{ cust.balanceIdr }}</p>
      } @else {
        <p>CIF tidak ditemukan.</p>
      }
    </section>
  `,
})
export class CifDetailComponent {
  private readonly directory = inject(CustomerDirectoryService);
  readonly cif = input.required<string>();
  readonly record = computed(() => this.directory.findByCif(this.cif()));
}
