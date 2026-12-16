// File: src/app/app.component.spec.ts
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { AppComponent } from './app.component';
import { TransferApprovalHarness } from './transfer-approval.harness';
import { TransferApprovalStore } from './transfer-approval.store';

describe('Modul 15 · Piramida Testing (Unit Store, HTTP Mock & ComponentHarness)', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [
        provideZonelessChangeDetection(),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    }).compileComponents();
  });

  it('menguji SignalStore + HttpTestingController + ComponentHarness secara terpadu', async () => {
    const httpTesting = TestBed.inject(HttpTestingController);
    const store = TestBed.inject(TransferApprovalStore);

    const loadPromise = store.loadQueue();
    const req = httpTesting.expectOne('/api/v1/approvals');
    req.flush([
      { id: 'TX-15', makerId: 'MKR-01', amountIdr: 2000000, approved: false },
    ]);
    await loadPromise;
    httpTesting.verify();

    expect(store.approve('TX-15', 'MKR-01')).toBe(false);
    expect(store.error()).toContain('BR-01');

    const fixture = TestBed.createComponent(AppComponent);
    const rootLoader = TestbedHarnessEnvironment.loader(fixture);
    const harness = await rootLoader.getHarness(TransferApprovalHarness);

    expect(await harness.getPendingText()).toContain('1');
    await harness.approveById('TX-15');
    expect(await harness.getPendingText()).toContain('0');
  });
});
