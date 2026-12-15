// File: src/domain/payment-strategy.ts
export type PaymentMethod = 'QRIS' | 'VA_BCA';

export interface PaymentQuote {
  readonly method: PaymentMethod;
  readonly adminFeeIdr: number;
  readonly expiryMinutes: number;
}

export interface PaymentStrategy {
  quote(subtotalIdr: number): PaymentQuote;
}

const QrisStrategy: PaymentStrategy = {
  quote: () => ({
    method: 'QRIS',
    adminFeeIdr: 0,
    expiryMinutes: 15,
  }),
};

const VirtualAccountStrategy: PaymentStrategy = {
  quote: () => ({
    method: 'VA_BCA',
    adminFeeIdr: 2500,
    expiryMinutes: 180,
  }),
};

export function getPaymentStrategy(method: PaymentMethod): PaymentStrategy {
  return method === 'QRIS' ? QrisStrategy : VirtualAccountStrategy;
}
