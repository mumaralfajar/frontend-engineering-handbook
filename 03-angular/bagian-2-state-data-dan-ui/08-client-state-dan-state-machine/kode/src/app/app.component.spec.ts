// File: src/app/app.component.spec.ts
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { AppComponent } from './app.component';
import { BranchFilterService } from './core/branch-filter.service';
import { TransferWorkflowStore } from './store/transfer-workflow.store';

describe('Modul 08 · SignalService & TransferWorkflowStore (BR-01)', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [provideZonelessChangeDetection()],
    }).compileComponents();
  });

  it('mengelola shared filter cabang via SignalService dan alur FSM SignalStore dengan pemblokiran self-approval BR-01', async () => {
    const fixture = TestBed.createComponent(AppComponent);
    const branchService = TestBed.inject(BranchFilterService);
    const store = TestBed.inject(TransferWorkflowStore);
    await fixture.whenStable();

    expect(branchService.selectedBranch()).toBe('ALL');
    branchService.selectBranch('SBY-02');
    await fixture.whenStable();
    expect(
      fixture.nativeElement.querySelector('[data-testid="branch"]')
        ?.textContent
    ).toContain('SBY-02');

    store.createDraft({
      id: 'TX-M08-1',
      makerId: 'USR-MAKER-1',
      amountIdr: 5000000,
    });
    store.submitForApproval();
    expect(store.status()).toBe('pending-approval');
    expect(store.isActionable()).toBe(true);

    // Self-approval oleh maker yang sama wajib ditolak (BR-01)
    store.approveByChecker('USR-MAKER-1');
    await fixture.whenStable();
    expect(store.status()).toBe('pending-approval');
    expect(store.lastError()).toContain('BR-01');

    // Checker berbeda berhasil menyetujui
    store.approveByChecker('USR-CHECKER-2');
    await fixture.whenStable();
    expect(store.status()).toBe('approved');
    expect(store.lastError()).toBeNull();
    expect(store.isActionable()).toBe(false);
  });
});
