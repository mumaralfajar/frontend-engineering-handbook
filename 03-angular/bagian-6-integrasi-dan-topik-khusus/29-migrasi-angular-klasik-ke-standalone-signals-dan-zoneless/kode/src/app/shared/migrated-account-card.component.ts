// File: src/app/shared/migrated-account-card.component.ts
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';

@Component({
  selector: 'fc-migrated-account-card',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section>
      <h2>{{ accountName() }}</h2>
      @if (isPriority()) {
        <span data-testid="tier">Nasabah Prioritas</span>
      } @else {
        <span data-testid="tier">Reguler</span>
      }
    </section>
  `,
})
export class MigratedAccountCardComponent {
  readonly accountName = input.required<string>();
  readonly balanceIdr = input.required<number>();
  readonly isPriority = computed(() => this.balanceIdr() >= 100_000_000);
}
