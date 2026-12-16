// File: src/app/transfer-confirm-dialog.component.ts
import { A11yModule } from '@angular/cdk/a11y';
import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';

@Component({
  selector: 'fc-transfer-confirm-dialog',
  imports: [A11yModule, MatButtonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section
      class="fc-dialog-panel"
      role="dialog"
      aria-modal="true"
      aria-labelledby="fc-confirm-title"
      cdkTrapFocus
      [cdkTrapFocusAutoCapture]="true"
    >
      <h2 id="fc-confirm-title">Konfirmasi Otorisasi Pemindahbukuan</h2>
      <p data-testid="dialog-summary">
        Nominal: Rp {{ amountIdr() }} · Tujuan: {{ targetAccount() }}
      </p>
      <div class="fc-gap-3">
        <button
          mat-flat-button
          type="button"
          data-testid="confirm-btn"
          (click)="confirmed.emit()"
        >
          Setujui Sekarang
        </button>
        <button
          mat-stroked-button
          type="button"
          data-testid="cancel-btn"
          (click)="cancelled.emit()"
        >
          Batal
        </button>
      </div>
    </section>
  `,
})
export class TransferConfirmDialogComponent {
  readonly amountIdr = input.required<number>();
  readonly targetAccount = input.required<string>();
  readonly confirmed = output<void>();
  readonly cancelled = output<void>();
}
