// File: src/app/libs/approval/data-access/approval-workflow.service.ts
import { Injectable, signal } from '@angular/core';

export type ApprovalStage =
  | 'draft'
  | 'submitted_maker'
  | 'checked_checker'
  | 'verified_final';

export interface ApprovalTaskItem {
  readonly cifId: string;
  readonly customerName: string;
  readonly amountIdr: number;
  readonly stage: ApprovalStage;
  readonly makerId?: string;
  readonly checkerId?: string;
  readonly verifierId?: string;
}

@Injectable({ providedIn: 'root' })
export class ApprovalWorkflowService {
  readonly items = signal<readonly ApprovalTaskItem[]>([
    {
      cifId: 'CIF-501',
      customerName: 'PT Nusantara Sejahtera',
      amountIdr: 25000000,
      stage: 'submitted_maker',
      makerId: 'MAKER-01',
    },
    {
      cifId: 'CIF-502',
      customerName: 'Dewi Lestari',
      amountIdr: 7500000,
      stage: 'checked_checker',
      makerId: 'MAKER-02',
      checkerId: 'CHECKER-04',
    },
  ]);

  advanceStage(cifId: string, actorId: string): ApprovalTaskItem {
    let updated: ApprovalTaskItem | undefined;
    this.items.update((list) =>
      list.map((item) => {
        if (item.cifId !== cifId) return item;
        if (item.stage === 'submitted_maker') {
          if (item.makerId === actorId) {
            throw new Error('BR-01: Checker tidak boleh sama dengan Maker.');
          }
          updated = { ...item, stage: 'checked_checker', checkerId: actorId };
          return updated;
        }
        if (item.stage === 'checked_checker') {
          if (item.makerId === actorId || item.checkerId === actorId) {
            throw new Error('BR-01: Verifier wajib berbeda dari Maker dan Checker.');
          }
          updated = { ...item, stage: 'verified_final', verifierId: actorId };
          return updated;
        }
        throw new Error('Tahap persetujuan tidak dapat dilanjutkan.');
      })
    );
    if (!updated) {
      throw new Error(`Item persetujuan ${cifId} tidak ditemukan.`);
    }
    return updated;
  }
}
