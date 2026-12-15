// File: src/fee-strategy.ts
export type Channel = 'QRIS' | 'VA' | 'EWALLET';

const FEE_TABLE: Record<Channel, number> = {
  QRIS: 0,
  VA: 2500,
  EWALLET: 1500,
};

export function computePaymentFeeIdr(channel: Channel): number {
  return FEE_TABLE[channel];
}
