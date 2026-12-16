// File: src/app/features/transfer/transfer.component.ts
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  type AbstractControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  type ValidationErrors,
  Validators,
} from '@angular/forms';
import { form, FormField, max, min, required } from '@angular/forms/signals';
import { Subject, exhaustMap } from 'rxjs';
import { CustomerDirectoryService } from '../../core/fincore.tokens';
import { RupiahCvaComponent } from '../../shared/rupiah-cva.component';

export function differentTransferAccounts(
  group: AbstractControl
): ValidationErrors | null {
  const source = group.get('sourceAccount')?.value;
  const target = group.get('targetAccount')?.value;
  return source && target && source === target ? { sameAccount: true } : null;
}

@Component({
  selector: 'fc-transfer-page',
  imports: [ReactiveFormsModule, FormField, RupiahCvaComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section>
      <h2>Form Pemindahbukuan FinCore (Signal Forms &amp; CVA BR-02)</h2>

      <div>
        <label>
          Batas Otorisasi (Signal Form):
          <input type="number" [formField]="approvalLimitForm.maxIdr" />
        </label>
        <span data-testid="signal-form-status">
          {{ approvalLimitForm().valid() ? 'VALID' : 'INVALID' }}
        </span>
      </div>

      <form [formGroup]="transferForm" (ngSubmit)="submit('IDEM-M1')">
        <label>
          Rekening Sumber:
          <input type="text" formControlName="sourceAccount" />
        </label>
        <label>
          Rekening Tujuan:
          <input type="text" formControlName="targetAccount" />
        </label>
        <fc-rupiah-input formControlName="amountIdr" />
        @if (transferForm.hasError('sameAccount')) {
          <p role="alert" data-testid="cross-error">
            Rekening sumber dan tujuan tidak boleh sama.
          </p>
        }
        <button type="submit" [disabled]="transferForm.invalid">
          Kirim Pemindahbukuan
        </button>
      </form>

      <p data-testid="receipts">Resi terkirim: {{ receipts().join(', ') || 'Belum ada' }}</p>
    </section>
  `,
})
export class TransferComponent {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly directory = inject(CustomerDirectoryService);
  private readonly destroyRef = inject(DestroyRef);

  readonly limitModel = signal({ maxIdr: 10000000 });
  readonly approvalLimitForm = form(this.limitModel, (path) => {
    required(path.maxIdr);
    min(path.maxIdr, 100000);
    max(path.maxIdr, 100000000);
  });

  readonly transferForm = this.fb.group(
    {
      sourceAccount: ['101-0001-001', [Validators.required]],
      targetAccount: ['101-0002-002', [Validators.required]],
      amountIdr: [500000, [Validators.min(10000)]],
    },
    { validators: [differentTransferAccounts] }
  );

  readonly receipts = signal<string[]>([]);
  readonly hasUnsavedDraft = signal(false);
  private readonly submit$ = new Subject<string>();

  constructor() {
    this.transferForm.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.hasUnsavedDraft.set(true);
      });

    this.submit$
      .pipe(
        exhaustMap((idempotencyKey) => {
          const val = this.transferForm.getRawValue();
          return this.directory.submitTransfer({
            sourceAccount: val.sourceAccount,
            targetAccount: val.targetAccount,
            amountIdr: val.amountIdr,
            idempotencyKey,
          });
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((res) => {
        this.receipts.update((list) => [...list, res.receiptId]);
        this.hasUnsavedDraft.set(false);
      });
  }

  submit(idempotencyKey: string): void {
    if (this.transferForm.invalid) return;
    this.submit$.next(idempotencyKey);
  }
}
