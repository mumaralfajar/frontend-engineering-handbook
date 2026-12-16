// File: src/app/app.component.ts
import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal,
} from '@angular/core';
import {
  type AbstractControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  type ValidationErrors,
  Validators,
} from '@angular/forms';
import { form, FormField, max, min, required } from '@angular/forms/signals';
import { RupiahCvaComponent } from './rupiah-cva.component';

export function differentAccountsValidator(
  group: AbstractControl
): ValidationErrors | null {
  const source = group.get('sourceAccount')?.value;
  const target = group.get('targetAccount')?.value;
  return source && target && source === target ? { sameAccount: true } : null;
}

@Component({
  selector: 'fc-root',
  imports: [ReactiveFormsModule, FormField, RupiahCvaComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main>
      <h1>FinCore Transfer &amp; Validasi Form</h1>

      <section>
        <h2>1. Signal Form (Limit Harian)</h2>
        <input
          type="number"
          data-testid="signal-amount"
          [formField]="limitForm.amount"
        />
        <p data-testid="signal-valid">
          Signal Form valid: {{ limitForm().valid() ? 'YA' : 'TIDAK' }}
        </p>
      </section>

      <section [formGroup]="transferForm">
        <h2>2. Typed Reactive Form + Rupiah CVA (BR-02)</h2>
        <fc-rupiah-input formControlName="amountIdr" />
        <p data-testid="reactive-errors">
          Error cross-field: {{ transferForm.hasError('sameAccount') ? 'YA' : 'TIDAK' }}
        </p>
      </section>
    </main>
  `,
})
export class AppComponent {
  private readonly fb = inject(NonNullableFormBuilder);

  readonly limitModel = signal({ amount: 250000 });
  readonly limitForm = form(this.limitModel, (path) => {
    required(path.amount);
    min(path.amount, 10000);
    max(path.amount, 50000000);
  });

  readonly transferForm = this.fb.group(
    {
      sourceAccount: ['101-0001', [Validators.required]],
      targetAccount: ['101-0002', [Validators.required]],
      amountIdr: [150000, [Validators.min(10000)]],
    },
    { validators: [differentAccountsValidator] }
  );
}
