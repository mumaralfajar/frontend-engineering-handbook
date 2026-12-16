// File: src/app/app.component.spec.ts
import { TestBed } from '@angular/core/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import {
  provideRouter,
  withComponentInputBinding,
} from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { describe, expect, it } from 'vitest';
import { routes } from './app.routes';
import { PortalRoleService } from './portal-role.service';

describe('Modul 05 — Functional Guards, ResolveFn & ComponentInputBinding', () => {
  it('mengikat :cif + resolved tier ke input komponen dan menegakkan CanMatchFn role guard', async () => {
    await TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideRouter(routes, withComponentInputBinding()),
      ],
    }).compileComponents();

    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/customers/CIF-1001');

    expect(
      harness.routeNativeElement?.querySelector('[data-testid="cif-heading"]')?.textContent
    ).toContain('CIF-1001');
    expect(
      harness.routeNativeElement?.querySelector('[data-testid="resolved-tier"]')?.textContent
    ).toContain('PRIORITAS');

    const roleSvc = TestBed.inject(PortalRoleService);
    roleSvc.currentRole.set('AUDITOR_READONLY');
    await expect(harness.navigateByUrl('/transfers')).rejects.toThrow(
      /NG04002|Cannot match/
    );
  });
});
