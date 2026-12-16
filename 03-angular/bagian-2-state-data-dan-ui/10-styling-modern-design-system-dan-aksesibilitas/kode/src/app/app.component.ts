// File: src/app/app.component.ts
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { TransferConfirmDialogComponent } from './transfer-confirm-dialog.component';

@Component({
  selector: 'fc-root',
  imports: [MatButtonModule, TransferConfirmDialogComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main>
      <h1>FinCore M10 · Material M3, CDK A11y &amp; ComponentHarness</h1>
      <p data-testid="auth-status">Status: {{ status() }}</p>
      <button mat-flat-button type="button" (click)="dialogOpen.set(true)">
        Buka Konfirmasi
      </button>

      @if (dialogOpen()) {
        <fc-transfer-confirm-dialog
          [amountIdr]="1500000"
          targetAccount="101-0002-002"
          (confirmed)="onConfirm()"
          (cancelled)="dialogOpen.set(false)"
        />
      }
    </main>
  `,
})
export class AppComponent {
  readonly dialogOpen = signal(false);
  readonly status = signal<'IDLE' | 'APPROVED'>('IDLE');

  onConfirm(): void {
    this.status.set('APPROVED');
    this.dialogOpen.set(false);
  }
}
