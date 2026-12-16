// File: src/app/core/pii-audit.service.ts
import { Injectable, signal } from '@angular/core';

export interface PiiRevealAuditEntry {
  readonly cif: string;
  readonly actorId: string;
  readonly reason: string;
}

@Injectable({ providedIn: 'root' })
export class PiiAuditService {
  private readonly auditLogSignal = signal<readonly PiiRevealAuditEntry[]>([]);
  readonly auditLog = this.auditLogSignal.asReadonly();

  maskNik(rawNik: string): string {
    const d = rawNik.replace(/\D/g, '');
    if (d.length < 8) return '****';
    return `${d.slice(0, 4)}${'*'.repeat(d.length - 8)}${d.slice(-4)}`;
  }

  revealNikWithAudit(
    cif: string,
    rawNik: string,
    actorId: string,
    reason: string
  ): string {
    const cleanReason = reason.trim();
    if (cleanReason.length < 5) {
      throw new Error(
        'BR-04: Pengungkapan NIK penuh wajib disertai alasan audit minimal 5 karakter.'
      );
    }
    this.auditLogSignal.update((logs) => [
      ...logs,
      { cif, actorId, reason: cleanReason },
    ]);
    return rawNik;
  }
}
