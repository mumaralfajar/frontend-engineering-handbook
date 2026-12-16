// File: src/app/shared/rupiah-cva.component.ts
import {
  ChangeDetectionStrategy,
  Component,
  forwardRef,
  signal,
} from '@angular/core';
import {
  type ControlValueAccessor,
  NG_VALUE_ACCESSOR,
} from '@angular/forms';

export function parseRupiahInteger(raw: string): number {
  const digits = raw.replace(/\D/g, '');
  return digits ? Number.parseInt(digits, 10) : 0;
}

export function formatRupiahDisplay(amount: number): string {
  return new Intl.NumberFormat('id-ID').format(Math.trunc(amount));
}

@Component({
  selector: 'fc-rupiah-input',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => RupiahCvaComponent),
      multi: true,
    },
  ],
  template: `
    <input
      type="text"
      inputmode="numeric"
      aria-label="Nominal Rupiah"
      [value]="displayValue()"
      [disabled]="disabled()"
      (input)="onUserInput($event)"
      (blur)="onTouched()"
    />
  `,
})
export class RupiahCvaComponent implements ControlValueAccessor {
  readonly displayValue = signal('0');
  readonly disabled = signal(false);

  private onChange: (value: number) => void = () => {};
  onTouched: () => void = () => {};

  writeValue(value: number | null): void {
    const num = typeof value === 'number' && Number.isFinite(value) ? Math.trunc(value) : 0;
    this.displayValue.set(formatRupiahDisplay(num));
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

  onUserInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const parsed = parseRupiahInteger(input.value);
    this.displayValue.set(formatRupiahDisplay(parsed));
    this.onChange(parsed);
  }
}
