// File: src/app/core/rbac-abac.service.ts
import { Injectable, inject, signal } from '@angular/core';
import type { CanMatchFn } from '@angular/router';

export interface PortalActor {
  readonly userId: string;
  readonly role: 'MAKER' | 'CHECKER';
  readonly branchCode: string;
}

export interface PendingTx {
  readonly id: string;
  readonly makerId: string;
  readonly branchCode: string;
}

@Injectable({ providedIn: 'root' })
export class RbacAbacService {
  private readonly actorSignal = signal<PortalActor>({
    userId: 'CHK-01',
    role: 'CHECKER',
    branchCode: 'JKT-01',
  });

  readonly actor = this.actorSignal.asReadonly();

  setActor(actor: PortalActor): void {
    this.actorSignal.set(actor);
  }

  canApproveTransfer(tx: PendingTx): boolean {
    const actor = this.actorSignal();
    return (
      actor.role === 'CHECKER' &&
      actor.userId !== tx.makerId &&
      actor.branchCode === tx.branchCode
    );
  }
}

export const checkerPortalCanMatch: CanMatchFn = () => {
  return inject(RbacAbacService).actor().role === 'CHECKER';
};
