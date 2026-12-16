// File: src/app/app.component.ts
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import {
  BranchFilterService,
  type FinCoreBranchCode,
} from './core/branch-filter.service';
import { TransferWorkflowStore } from './store/transfer-workflow.store';

@Component({
  selector: 'fc-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main>
      <h1>FinCore M08 · SignalStore &amp; State Machine (BR-01)</h1>
      <p data-testid="branch">Cabang aktif: {{ branchFilter.selectedBranch() }}</p>
      <p data-testid="fsm-status">Status FSM: {{ workflow.status() }}</p>
      <p data-testid="fsm-amount">Nominal: Rp {{ workflow.activeAmountIdr() }}</p>
      @if (workflow.lastError(); as err) {
        <p role="alert" data-testid="fsm-error">{{ err }}</p>
      }
      <button type="button" (click)="setBranch('JKT-01')">Pilih JKT-01</button>
      <button type="button" (click)="startDraft()">Buat Draft</button>
      <button type="button" (click)="workflow.submitForApproval()">
        Ajukan Otorisasi
      </button>
      <button
        type="button"
        [disabled]="!workflow.isActionable()"
        (click)="workflow.approveByChecker('CHK-09')"
      >
        Setujui (CHK-09)
      </button>
    </main>
  `,
})
export class AppComponent {
  readonly branchFilter = inject(BranchFilterService);
  readonly workflow = inject(TransferWorkflowStore);

  setBranch(branch: FinCoreBranchCode): void {
    this.branchFilter.selectBranch(branch);
  }

  startDraft(): void {
    this.workflow.createDraft({
      id: 'TX-2026-08',
      makerId: 'MKR-01',
      amountIdr: 2500000,
    });
  }
}
