// File: src/app/fincore-m1.spec.ts
import { TestBed } from '@angular/core/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { describe, expect, it } from 'vitest';
import { routes } from './app.routes';
import { CifSearchComponent } from './features/cif-search/cif-search.component';
import { TransferComponent } from './features/transfer/transfer.component';
import { parseRupiahInteger } from './shared/rupiah-cva.component';

describe('Capstone FinCore Portal — Milestone M1', () => {
  it('me-render lazy route /cif dengan switchMap anti-race-condition dan MaskNikPipe BR-04', async () => {
    await TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideRouter(routes, withComponentInputBinding()),
      ],
    }).compileComponents();

    const harness = await RouterTestingHarness.create();
    const cmp = await harness.navigateByUrl('/cif', CifSearchComponent);
    await new Promise((r) => setTimeout(r, 30));
    await harness.fixture.whenStable();

    const maskedNik = harness.routeNativeElement?.querySelector('[data-testid="nik-masked"]');
    expect(maskedNik?.textContent).toContain('3171********0001');

    cmp.search('SLOW');
    cmp.search('Budi');
    await new Promise((r) => setTimeout(r, 110));
    await harness.fixture.whenStable();

    expect(cmp.customers().map((c) => c.cif)).toEqual(['CIF-1002']);

    await harness.navigateByUrl('/cif/CIF-1001');
    expect(
      harness.routeNativeElement?.querySelector('[data-testid="detail-heading"]')?.textContent
    ).toContain('CIF-1001');
  });

  it('memvalidasi Signal Forms, CVA Rupiah BR-02, cross-field, dan exhaustMap BR-03 di /transfer', async () => {
    expect(parseRupiahInteger('Rp 1.250.000')).toBe(1250000);

    await TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideRouter(routes, withComponentInputBinding()),
      ],
    }).compileComponents();

    const harness = await RouterTestingHarness.create();
    const cmp = await harness.navigateByUrl('/transfer', TransferComponent);
    await harness.fixture.whenStable();

    expect(
      harness.routeNativeElement?.querySelector('[data-testid="signal-form-status"]')?.textContent
    ).toContain('VALID');

    cmp.transferForm.patchValue({ targetAccount: '101-0001-001' });
    await harness.fixture.whenStable();
    expect(
      harness.routeNativeElement?.querySelector('[data-testid="cross-error"]')?.textContent
    ).toContain('tidak boleh sama');

    cmp.transferForm.patchValue({ targetAccount: '101-0002-002' });
    cmp.submit('KEY-1');
    cmp.submit('KEY-2');
    await new Promise((r) => setTimeout(r, 80));
    await harness.fixture.whenStable();

    expect(cmp.receipts()).toEqual(['FC-TRX-KEY-1']);
  });
});
