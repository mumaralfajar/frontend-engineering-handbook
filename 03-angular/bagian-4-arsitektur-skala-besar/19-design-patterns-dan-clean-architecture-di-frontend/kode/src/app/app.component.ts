// File: src/app/app.component.ts
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { TransferCheckoutFacade } from './facade/transfer-checkout.facade';

@Component({
  selector: 'fc-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main>
      <h1>FinCore M19 · Facade, Strategy &amp; Adapter</h1>
      <button
        type="button"
        (click)="facade.submitQuotedTransfer('BI-FAST', 500000)"
      >
        Kirim BI-FAST
      </button>
      @if (facade.lastReceipt(); as receipt) {
        <p data-testid="receipt">
          {{ receipt.referenceId }} · Total Rp {{ receipt.totalDebitIdr }}
        </p>
      }
    </main>
  `,
})
export class AppComponent {
  readonly facade = inject(TransferCheckoutFacade);
}
