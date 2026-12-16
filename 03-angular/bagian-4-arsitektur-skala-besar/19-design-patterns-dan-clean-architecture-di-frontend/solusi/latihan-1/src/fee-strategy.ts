// File: src/fee-strategy.ts
export type Channel = 'BI-FAST' | 'RTGS' | 'SKN';

const FEES: Record<Channel, number> = {
  'BI-FAST': 2500,
  RTGS: 30000,
  SKN: 2900,
};

export function resolveTransferFeeIdr(channel: Channel): number {
  return FEES[channel];
}
