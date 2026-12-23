// File: src/app/app.component.spec.ts
import { CSP_NONCE, provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { AppComponent } from './app.component';
import { PiiAuditService } from './core/pii-audit.service';
import { RbacAbacService } from './core/rbac-abac.service';

describe('Modul 14 · RBAC/ABAC BR-01, XSS Auto-Escape & UU PDP BR-04', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [
        provideZonelessChangeDetection(),
        { provide: CSP_NONCE, useValue: 'fincore-test-nonce' },
      ],
    }).compileComponents();
  });

  it('menegakkan BR-01 ABAC, auto-escaping XSS, dan audit pengungkapan NIK BR-04', async () => {
    const fixture = TestBed.createComponent(AppComponent);
    const rbac = TestBed.inject(RbacAbacService);
    const pii = TestBed.inject(PiiAuditService);
    await fixture.whenStable();

    expect(
      rbac.canApproveTransfer({
        id: 'TX-1',
        makerId: 'CHK-01',
        branchCode: 'JKT-01',
      })
    ).toBe(false);
    expect(
      rbac.canApproveTransfer({
        id: 'TX-2',
        makerId: 'MKR-02',
        branchCode: 'JKT-01',
      })
    ).toBe(true);

    const noteEl = fixture.nativeElement.querySelector(
      '[data-testid="safe-note"]'
    );
    expect(noteEl?.querySelector('script')).toBeNull();
    expect(noteEl?.textContent).toContain('<script>alert(1)</script>');

    expect(() =>
      pii.revealNikWithAudit('CIF-1', '3171000000000001', 'CHK-01', '')
    ).toThrow(/BR-04/);
    expect(
      pii.revealNikWithAudit(
        'CIF-1',
        '3171000000000001',
        'CHK-01',
        'Verifikasi\r\nKYC\u0000cabang'
      )
    ).toBe('3171000000000001');
    expect(pii.auditLog()).toHaveLength(1);
    const entry = pii.auditLog()[0]!;
    expect(entry.reason).toBe('Verifikasi  KYC cabang');
    expect(entry.recordedAtIso).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });
});
