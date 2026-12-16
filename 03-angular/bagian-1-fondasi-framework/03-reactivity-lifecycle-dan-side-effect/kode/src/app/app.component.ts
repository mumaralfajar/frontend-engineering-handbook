// File: src/app/app.component.ts
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  linkedSignal,
  signal,
  untracked,
} from '@angular/core';

const BRANCH_ACCOUNTS: Record<'JKT' | 'SBY', string[]> = {
  JKT: ['101-0001-JKT', '101-0002-JKT'],
  SBY: ['202-0001-SBY', '202-0002-SBY'],
};

@Component({
  selector: 'fc-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main>
      <h1>FinCore Pemilih Cabang &amp; Rekening</h1>
      <p data-testid="active-account">
        Cabang: {{ selectedBranch() }} · Rekening: {{ activeAccount() }}
      </p>
      <p data-testid="summary">{{ branchSummary() }}</p>
      <button type="button" (click)="switchBranch('SBY')">Pindah ke SBY</button>
    </main>
  `,
})
export class AppComponent {
  private readonly destroyRef = inject(DestroyRef);

  readonly operatorId = signal('TELLER-09');
  readonly selectedBranch = signal<'JKT' | 'SBY'>('JKT');
  readonly availableAccounts = computed(
    () => BRANCH_ACCOUNTS[this.selectedBranch()]
  );

  readonly activeAccount = linkedSignal<string[], string>({
    source: this.availableAccounts,
    computation: (accounts) => accounts[0] ?? '',
  });

  readonly branchSummary = computed(() => {
    const branch = this.selectedBranch();
    const operator = untracked(() => this.operatorId());
    return `${branch} (${this.availableAccounts().length} rekening) · Operator ${operator}`;
  });

  readonly cleanupCount = signal(0);

  constructor() {
    effect((onCleanup) => {
      const acc = this.activeAccount();
      const timer = setTimeout(() => {
        void acc;
      }, 100);
      onCleanup(() => {
        clearTimeout(timer);
        this.cleanupCount.update((c) => c + 1);
      });
    });

    this.destroyRef.onDestroy(() => {
      // Hook pembersihan eksplisit saat komponen dihancurkan
    });
  }

  switchBranch(branch: 'JKT' | 'SBY'): void {
    this.selectedBranch.set(branch);
  }
}
