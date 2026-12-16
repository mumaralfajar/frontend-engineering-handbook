// File: src/app/account-card.component.ts
import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
} from '@angular/core';

export interface AccountSummary {
  cif: string;
  holderName: string;
  status: 'ACTIVE' | 'FROZEN' | 'PENDING';
  balanceIdr: number;
}

@Component({
  selector: 'fc-account-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <article [attr.data-cif]="account().cif">
      @let item = account();
      <h3>{{ item.holderName }} ({{ item.cif }})</h3>
      @switch (item.status) {
        @case ('ACTIVE') { <span data-testid="badge">Aktif</span> }
        @case ('FROZEN') { <span data-testid="badge">Terblokir</span> }
        @default { <span data-testid="badge">Menunggu</span> }
      }
      <p>Saldo: Rp {{ item.balanceIdr }}</p>
      <div class="actions">
        <ng-content select="[card-actions]" />
        <button type="button" (click)="selected.emit(item.cif)">
          Pilih CIF
        </button>
      </div>
    </article>
  `,
})
export class AccountCardComponent {
  readonly account = input.required<AccountSummary>();
  readonly selected = output<string>();
}
