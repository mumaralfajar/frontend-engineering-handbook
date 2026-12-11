// File: src/config-tokens.ts
export type SettlementMode = 'instant' | 'batch';

export interface PaymentChannelConfig {
  readonly label: string;
  readonly feeBasisPoints: number;
  readonly maxSingleTxIdr: number;
  readonly settlementMode: SettlementMode;
}

export const PAYMENT_CHANNELS = {
  qris: {
    label: 'QRIS Dinamis',
    feeBasisPoints: 70,
    maxSingleTxIdr: 10_000_000,
    settlementMode: 'instant',
  },
  va_bca: {
    label: 'Virtual Account BCA',
    feeBasisPoints: 40,
    maxSingleTxIdr: 50_000_000,
    settlementMode: 'instant',
  },
  bank_transfer: {
    label: 'Transfer Kliring H+1',
    feeBasisPoints: 25,
    maxSingleTxIdr: 250_000_000,
    settlementMode: 'batch',
  },
} as const satisfies Record<string, PaymentChannelConfig>;

export type PaymentChannelId = keyof typeof PAYMENT_CHANNELS;

export function assertNever(value: never, context = 'nilai tak terduga'): never {
  throw new Error(`Kasus tidak tertangani (${context}): ${String(value)}`);
}

export function describeSettlementMode(mode: SettlementMode): string {
  switch (mode) {
    case 'instant':
      return 'Dana tercatat seketika setelah verifikasi sukses';
    case 'batch':
      return 'Dana direkonsiliasi pada siklus kliring akhir hari';
    default:
      return assertNever(mode, 'SettlementMode');
  }
}

export function isPaymentChannelId(raw: string): raw is PaymentChannelId {
  return Object.hasOwn(PAYMENT_CHANNELS, raw);
}

export function computeChannelFeeIdr(channel: PaymentChannelId, amountIdr: number): number {
  if (!Number.isInteger(amountIdr) || amountIdr < 0) {
    throw new RangeError('Nominal transaksi harus bilangan bulat Rupiah >= 0.');
  }
  const config = PAYMENT_CHANNELS[channel];
  if (amountIdr > config.maxSingleTxIdr) {
    throw new RangeError(
      `Nominal Rp ${amountIdr} melampaui batas kanal ${config.label} (maks Rp ${config.maxSingleTxIdr}).`,
    );
  }
  return Math.round((amountIdr * config.feeBasisPoints) / 10_000);
}
