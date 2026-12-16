// File: src/app/app.component.spec.ts
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { AppComponent } from './app.component';
import { TransferConfirmHarness } from './transfer-confirm.harness';

describe('Modul 10 · Material M3, CDK A11y & ComponentHarness', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [provideZonelessChangeDetection()],
    }).compileComponents();
  });

  it('membuka dialog aksesibel (aria-modal) dan menyetujui transaksi melalui ComponentHarness', async () => {
    const fixture = TestBed.createComponent(AppComponent);
    const harness = await TestbedHarnessEnvironment.harnessForFixture(
      fixture,
      TransferConfirmHarness
    );

    expect(await harness.getStatusText()).toContain('IDLE');
    await harness.openDialog();

    const dialogEl = fixture.nativeElement.querySelector('[role="dialog"]');
    expect(dialogEl?.getAttribute('aria-modal')).toBe('true');

    const clicked = await harness.confirmIfVisible();
    expect(clicked).toBe(true);
    expect(await harness.getStatusText()).toContain('APPROVED');
  });
});
