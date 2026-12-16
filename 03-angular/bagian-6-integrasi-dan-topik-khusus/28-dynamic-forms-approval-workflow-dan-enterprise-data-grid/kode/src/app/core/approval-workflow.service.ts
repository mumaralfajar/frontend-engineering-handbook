// File: src/app/core/approval-workflow.service.ts
import { Injectable, signal } from '@angular/core';

export type ApprovalStage =
  | 'draft'
  | 'submitted_maker'
  | 'checked_checker'
  | 'verified_final'
  | 'rejected';

export interface ApprovalRecord {
  readonly requestId: string;
  readonly stage: ApprovalStage;
  readonly makerId?: string;
  readonly checkerId?: string;
  readonly verifierId?: string;
  readonly auditTrail: readonly string[];
}

@Injectable({ providedIn: 'root' })
export class ApprovalWorkflowService {
  readonly record = signal<ApprovalRecord>({
    requestId: 'REQ-2801',
    stage: 'draft',
    auditTrail: [],
  });

  submitMaker(actorId: string): void {
    const cur = this.record();
    if (cur.stage !== 'draft') {
      throw new Error('Transisi tidak valid: hanya draft yang dapat diajukan Maker.');
    }
    this.record.set({
      ...cur,
      stage: 'submitted_maker',
      makerId: actorId,
      auditTrail: [...cur.auditTrail, `MAKER:${actorId}`],
    });
  }

  approveChecker(actorId: string): void {
    const cur = this.record();
    if (cur.stage !== 'submitted_maker') {
      throw new Error('Transisi tidak valid: belum diajukan Maker.');
    }
    if (cur.makerId === actorId) {
      throw new Error('BR-01: Checker tidak boleh sama dengan Maker.');
    }
    this.record.set({
      ...cur,
      stage: 'checked_checker',
      checkerId: actorId,
      auditTrail: [...cur.auditTrail, `CHECKER:${actorId}`],
    });
  }

  verifyFinal(actorId: string): void {
    const cur = this.record();
    if (cur.stage !== 'checked_checker') {
      throw new Error('Transisi tidak valid: belum disetujui Checker.');
    }
    if (cur.checkerId === actorId || cur.makerId === actorId) {
      throw new Error('BR-01: Verifier wajib berbeda dari Maker dan Checker.');
    }
    this.record.set({
      ...cur,
      stage: 'verified_final',
      verifierId: actorId,
      auditTrail: [...cur.auditTrail, `VERIFIER:${actorId}`],
    });
  }
}
