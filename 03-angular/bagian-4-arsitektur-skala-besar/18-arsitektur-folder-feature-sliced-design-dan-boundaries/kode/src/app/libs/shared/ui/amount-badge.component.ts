// File: src/app/libs/shared/ui/amount-badge.component.ts
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { formatRupiahBr02 } from '../util/rupiah.util';

@Component({
  selector: 'fc-amount-badge',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span data-testid="amount-badge">{{ formatted() }}</span>`,
})
export class AmountBadgeComponent {
  readonly amountIdr = input.required<number>();
  readonly formatted = computed(() => formatRupiahBr02(this.amountIdr()));
}
