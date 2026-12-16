// File: src/app/core/branch-filter.service.ts
import { Injectable, signal } from '@angular/core';

export type FinCoreBranchCode = 'ALL' | 'JKT-01' | 'SBY-02' | 'BDG-03';

/**
 * Signal Service ringan untuk shared state filter cabang di satu area fitur.
 */
@Injectable({ providedIn: 'root' })
export class BranchFilterService {
  private readonly selectedBranchSignal = signal<FinCoreBranchCode>('ALL');

  readonly selectedBranch = this.selectedBranchSignal.asReadonly();

  selectBranch(branch: FinCoreBranchCode): void {
    this.selectedBranchSignal.set(branch);
  }

  reset(): void {
    this.selectedBranchSignal.set('ALL');
  }
}
