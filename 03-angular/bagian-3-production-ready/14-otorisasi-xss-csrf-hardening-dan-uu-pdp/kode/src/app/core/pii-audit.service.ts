// File: src/app/core/pii-audit.service.ts
import { InjectionToken, Injectable, inject, signal } from '@angular/core';

export const PII_AUDIT_CLOCK = new InjectionToken<() => string>(
  'PII_AUDIT_CLOCK',
  {
    providedIn: 'root',
    factory: () => () => new Date().toISOString(),
  }
);

export interface PiiRevealAuditEntry {
  readonly cif: string;
  readonly actorId: string;
  readonly reason: string;
  readonly recordedAtIso: string;
}

const CONTROL_CHAR_REGEX = /[\u0000-\u001F\u007F]/g;

/**
 * MOCK UI in-memory untuk demonstrasi alur alasan & pencatatan pengungkapan NIK (BR-04).
 * Di production, otorisasi pengungkapan NIK serta penyimpanan audit trail append-only
 * wajib dilakukan di backend (server-side) dan tidak boleh mengandalkan Signal browser.
 */
@Injectable({ providedIn: 'root' })
export class PiiAuditService {
  private readonly clock = inject(PII_AUDIT_CLOCK);
  private readonly auditLogSignal = signal<readonly PiiRevealAuditEntry[]>([]);
  readonly auditLog = this.auditLogSignal.asReadonly();

  maskNik(rawNik: string): string {
    const d = rawNik.replace(/\D/g, '');
    if (d.length < 8) return '****';
    return `${d.slice(0, 4)}${'*'.repeat(d.length - 8)}${d.slice(-4)}`;
  }

  sanitizeReason(rawReason: string): string {
    return rawReason.replace(CONTROL_CHAR_REGEX, ' ').trim();
  }

  revealNikWithAudit(
    cif: string,
    rawNik: string,
    actorId: string,
    reason: string
  ): string {
    const cleanReason = this.sanitizeReason(reason);
    if (cleanReason.length < 5) {
      throw new Error(
        'BR-04: Pengungkapan NIK penuh wajib disertai alasan audit minimal 5 karakter.'
      );
    }
    this.auditLogSignal.update((logs) => [
      ...logs,
      {
        cif,
        actorId,
        reason: cleanReason,
        recordedAtIso: this.clock(),
      },
    ]);
    return rawNik;
  }
}
