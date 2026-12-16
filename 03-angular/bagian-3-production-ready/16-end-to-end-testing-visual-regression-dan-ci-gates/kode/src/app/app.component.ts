// File: src/app/app.component.ts
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';

@Component({
  selector: 'fc-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main>
      <h1>FinCore M16 · E2E Playwright &amp; CI Gates</h1>
      <p role="status" data-testid="tx-status">Status: {{ status() }}</p>
      <button type="button" (click)="submitMaker()">Ajukan Transaksi</button>
      <button
        type="button"
        [disabled]="status() !== 'PENDING_APPROVAL'"
        (click)="approveChecker()"
      >
        Setujui Checker
      </button>
    </main>
  `,
})
export class AppComponent {
  readonly status = signal<'DRAFT' | 'PENDING_APPROVAL' | 'APPROVED'>('DRAFT');

  submitMaker(): void {
    this.status.set('PENDING_APPROVAL');
  }

  approveChecker(): void {
    if (this.status() === 'PENDING_APPROVAL') {
      this.status.set('APPROVED');
    }
  }
}
