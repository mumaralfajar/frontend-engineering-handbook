// File: src/app/app.component.spec.ts
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { AppComponent } from './app.component';
import {
  BiFastFeeStrategy,
  RtgsFeeStrategy,
  SknFeeStrategy,
  TRANSFER_FEE_STRATEGIES,
} from './domain/transfer-fee.strategy';
import { TransferCheckoutFacade } from './facade/transfer-checkout.facade';

describe('Modul 19 · Strategy InjectionToken multi:true, Adapter & Facade', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [
        provideZonelessChangeDetection(),
        {
          provide: TRANSFER_FEE_STRATEGIES,
          useClass: BiFastFeeStrategy,
          multi: true,
        },
        {
          provide: TRANSFER_FEE_STRATEGIES,
          useClass: RtgsFeeStrategy,
          multi: true,
        },
        {
          provide: TRANSFER_FEE_STRATEGIES,
          useClass: SknFeeStrategy,
          multi: true,
        },
      ],
    }).compileComponents();
  });

  it('meng-inject semua Strategy multi:true dan memetakan total debit lewat Facade + Adapter', async () => {
    const fixture = TestBed.createComponent(AppComponent);
    const facade = TestBed.inject(TransferCheckoutFacade);

    expect(facade.quoteFeeIdr('BI-FAST', 100000)).toBe(2500);
    expect(facade.quoteFeeIdr('RTGS', 100000000)).toBe(30000);
    expect(facade.quoteFeeIdr('SKN', 500000)).toBe(2900);

    facade.submitQuotedTransfer('BI-FAST', 500000);
    await fixture.whenStable();

    expect(
      fixture.nativeElement.querySelector('[data-testid="receipt"]')
        ?.textContent
    ).toContain('502500');
  });
});
