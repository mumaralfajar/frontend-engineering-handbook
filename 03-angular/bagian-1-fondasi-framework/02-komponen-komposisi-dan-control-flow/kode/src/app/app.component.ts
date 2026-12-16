// File: src/app/app.component.ts
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  model,
  signal,
} from '@angular/core';
import {
  AccountCardComponent,
  type AccountSummary,
} from './account-card.component';

@Component({
  selector: 'fc-root',
  imports: [AccountCardComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main>
      <h1>FinCore Daftar Rekening</h1>
      <p data-testid="selected-cif">Terpilih: {{ selectedCif() ?? 'Belum ada' }}</p>

      @if (filteredAccounts().length > 0) {
        @for (acc of filteredAccounts(); track acc.cif) {
          <fc-account-card
            [account]="acc"
            (selected)="selectedCif.set($event)"
          >
            <span card-actions>Audit CIF</span>
          </fc-account-card>
        }
      } @else {
        <p data-testid="empty-state">Tidak ada rekening pada filter ini.</p>
      }
    </main>
  `,
})
export class AppComponent {
  readonly statusFilter = model<'ALL' | 'ACTIVE' | 'FROZEN'>('ALL');
  readonly selectedCif = signal<string | null>(null);
  readonly accounts = signal<AccountSummary[]>([
    { cif: 'CIF-1001', holderName: 'Siti Rahma', status: 'ACTIVE', balanceIdr: 25000000 },
    { cif: 'CIF-1002', holderName: 'Budi Santoso', status: 'FROZEN', balanceIdr: 1200000 },
  ]);

  readonly filteredAccounts = computed(() => {
    const f = this.statusFilter();
    if (f === 'ALL') return this.accounts();
    return this.accounts().filter((a) => a.status === f);
  });
}
