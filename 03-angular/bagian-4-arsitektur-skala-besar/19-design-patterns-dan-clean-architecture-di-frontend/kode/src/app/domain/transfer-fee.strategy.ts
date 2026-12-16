// File: src/app/domain/transfer-fee.strategy.ts
import { InjectionToken } from '@angular/core';

export type TransferChannel = 'BI-FAST' | 'RTGS' | 'SKN';

export interface TransferFeeStrategy {
  readonly channel: TransferChannel;
  calculateFeeIdr(amountIdr: number): number;
}

export const TRANSFER_FEE_STRATEGIES = new InjectionToken<
  readonly TransferFeeStrategy[]
>('TRANSFER_FEE_STRATEGIES');

export class BiFastFeeStrategy implements TransferFeeStrategy {
  readonly channel = 'BI-FAST' as const;
  calculateFeeIdr(_amountIdr: number): number {
    return 2500;
  }
}

export class RtgsFeeStrategy implements TransferFeeStrategy {
  readonly channel = 'RTGS' as const;
  calculateFeeIdr(_amountIdr: number): number {
    return 30000;
  }
}

export class SknFeeStrategy implements TransferFeeStrategy {
  readonly channel = 'SKN' as const;
  calculateFeeIdr(_amountIdr: number): number {
    return 2900;
  }
}
