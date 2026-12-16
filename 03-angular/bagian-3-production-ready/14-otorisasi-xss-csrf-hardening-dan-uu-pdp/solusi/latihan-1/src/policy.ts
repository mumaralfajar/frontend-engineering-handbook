// File: src/policy.ts
export interface PolicyActor {
  readonly userId: string;
  readonly role: 'MAKER' | 'CHECKER';
  readonly branchCode: string;
}

export interface PolicyTx {
  readonly makerId: string;
  readonly branchCode: string;
}

export function evaluateMakerCheckerPolicy(
  actor: PolicyActor,
  tx: PolicyTx
): { readonly allowed: boolean; readonly reason?: string } {
  if (actor.role !== 'CHECKER') {
    return { allowed: false, reason: 'RBAC: Wajib role CHECKER.' };
  }
  if (actor.userId === tx.makerId) {
    return { allowed: false, reason: 'BR-01: Self-approval dilarang.' };
  }
  if (actor.branchCode !== tx.branchCode) {
    return { allowed: false, reason: 'ABAC: Cabang tidak cocok.' };
  }
  return { allowed: true };
}
