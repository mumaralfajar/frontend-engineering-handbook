// File: src/app/shared/rupiah-input.component.ts
import {
  ChangeDetectionStrategy,
  Component,
  forwardRef,
  inject,
  signal,
} from '@angular/core';
import { type ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { IndonesiaLocaleService } from '../core/indonesia-locale.service';

@Component({
  selector: 'fc-rupiah-input',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => RupiahInputComponent),
      multi: true,
    },
  ],
  template: `
    <input
      type="text"
      inputmode="numeric"
      aria-label="Nominal Rupiah"
      [disabled]="disabled()"
      [value]="displayValue()"
      (input)="onInput($event)"
      (blur)="onTouched()"
    />
  `,
})
export class RupiahInputComponent implements ControlValueAccessor {
  private readonly locale = inject(IndonesiaLocaleService);
  readonly amount = signal(0);
  readonly displayValue = signal('0');
  readonly disabled = signal(false);

  onChange: (value: number) => void = () => {};
  onTouched: () => void = () => {};

  writeValue(value: number | null): void {
    const safe = typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : 0;
    this.amount.set(safe);
    this.displayValue.set(new Intl.NumberFormat('id-ID').format(safe));
  }

  registerOnChange(fn: (value: number) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.disabled.set(isDisabled);
  }

  onInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const parsed = this.locale.parseRupiahInput(input.value);
    this.amount.set(parsed);
    const formatted = new Intl.NumberFormat('id-ID').format(parsed);
    this.displayValue.set(formatted);
    input.value = formatted;
    this.onChange(parsed);
  }
}
