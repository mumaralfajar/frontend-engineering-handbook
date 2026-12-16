// File: src/app/facade/transfer-checkout.facade.ts
import { Injectable, inject, signal } from '@angular/core';
import {
  TRANSFER_FEE_STRATEGIES,
  type TransferChannel,
} from '../domain/transfer-fee.strategy';
import {
  type CleanTransferReceipt,
  CoreTransferAdapter,
} from '../infrastructure/core-transfer.adapter';

@Injectable({ providedIn: 'root' })
export class TransferCheckoutFacade {
  private readonly strategies = inject(TRANSFER_FEE_STRATEGIES);
  private readonly adapter = inject(CoreTransferAdapter);
  private readonly lastReceiptSignal = signal<CleanTransferReceipt | null>(
    null
  );

  readonly lastReceipt = this.lastReceiptSignal.asReadonly();

  quoteFeeIdr(channel: TransferChannel, amountIdr: number): number {
    const strategy = this.strategies.find((s) => s.channel === channel);
    if (!strategy) {
      throw new Error(`Strategy biaya untuk kanal ${channel} tidak ditemukan.`);
    }
    return strategy.calculateFeeIdr(amountIdr);
  }

  submitQuotedTransfer(channel: TransferChannel, amountIdr: number): void {
    const feeIdr = this.quoteFeeIdr(channel, amountIdr);
    const receipt = this.adapter.toDomainReceipt({
      tx_ref: `FC-${channel}-01`,
      amount_idr: amountIdr,
      fee_idr: feeIdr,
    });
    this.lastReceiptSignal.set(receipt);
  }
}
