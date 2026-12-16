// File: src/app/app.component.ts
import { CurrencyPipe, DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { IndonesiaLocaleService } from './core/indonesia-locale.service';
import { RupiahInputComponent } from './shared/rupiah-input.component';

@Component({
  selector: 'fc-root',
  standalone: true,
  imports: [CurrencyPipe, DatePipe, ReactiveFormsModule, RupiahInputComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main>
      <h1>Portal FinCore · i18n &amp; Multi-Timezone</h1>
      <p data-testid="currency-pipe">{{ nominal() | currency: 'IDR' : 'symbol-narrow' : '1.0-0' }}</p>
      <p data-testid="branch-time">{{ locale.formatTimezone(utcTime(), 'WITA') }}</p>
      <p data-testid="date-pipe">{{ utcTime() | date: 'shortTime' : '+0700' }}</p>
      <fc-rupiah-input [formControl]="transferControl" />
    </main>
  `,
})
export class AppComponent {
  readonly locale = inject(IndonesiaLocaleService);
  readonly nominal = signal(1500000);
  readonly utcTime = signal('2026-08-17T16:30:00Z');
  readonly transferControl = new FormControl<number>(1500000, { nonNullable: true });
}
