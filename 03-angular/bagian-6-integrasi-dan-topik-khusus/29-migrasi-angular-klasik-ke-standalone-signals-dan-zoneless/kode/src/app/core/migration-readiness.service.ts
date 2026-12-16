// File: src/app/core/migration-readiness.service.ts
import { Injectable } from '@angular/core';

export interface MigrationAuditReport {
  readonly legacyPatterns: readonly string[];
  readonly zonelessReady: boolean;
  readonly scorePercent: number;
}

const CHECKS: readonly { readonly label: string; readonly pattern: RegExp }[] = [
  { label: 'NgModule', pattern: /@NgModule\b/ },
  { label: 'StructuralDirectiveLegacy', pattern: /\*ngIf|\*ngFor/ },
  { label: 'DecoratorInput', pattern: /@Input\s*\(/ },
  { label: 'NgZoneDependency', pattern: /\bNgZone\b/ },
];

@Injectable({ providedIn: 'root' })
export class MigrationReadinessService {
  auditMigrationSource(source: string): MigrationAuditReport {
    const found = CHECKS.filter((c) => c.pattern.test(source)).map((c) => c.label);
    const scorePercent = Math.round(((CHECKS.length - found.length) / CHECKS.length) * 100);
    return {
      legacyPatterns: found,
      zonelessReady: found.length === 0,
      scorePercent,
    };
  }
}
