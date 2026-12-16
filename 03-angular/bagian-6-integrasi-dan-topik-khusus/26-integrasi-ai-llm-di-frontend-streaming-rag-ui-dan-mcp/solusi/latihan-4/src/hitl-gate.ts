// File: src/hitl-gate.ts
export interface HitlInput {
  readonly summary: string;
  readonly reviewerId: string;
}

export function evaluateHumanInTheLoopGate(input: HitlInput): {
  readonly allowed: boolean;
  readonly reason: string;
} {
  if (/\b\d{16}\b/.test(input.summary)) {
    return { allowed: false, reason: 'BR-04: Payload mengandung NIK 16 digit.' };
  }
  if (!input.reviewerId.trim()) {
    return { allowed: false, reason: 'BR-01: Reviewer wajib dikonfirmasi.' };
  }
  return { allowed: true, reason: 'Disetujui oleh reviewer.' };
}
