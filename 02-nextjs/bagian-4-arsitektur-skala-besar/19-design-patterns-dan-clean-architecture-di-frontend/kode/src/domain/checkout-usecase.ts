// File: src/domain/checkout-usecase.ts
import { getPaymentStrategy, type PaymentMethod } from './payment-strategy';

export interface CatalogPricePort {
  findUnitPriceIdr(productId: string): Promise<number | null>;
}

export interface CheckoutOutcome {
  readonly productId: string;
  readonly quantity: number;
  readonly method: PaymentMethod;
  readonly subtotalIdr: number;
  readonly adminFeeIdr: number;
  readonly totalIdr: number;
  readonly expiryMinutes: number;
}

export async function executeCheckoutUseCase(
  port: CatalogPricePort,
  input: { readonly productId: string; readonly quantity: number; readonly method: PaymentMethod },
): Promise<CheckoutOutcome | null> {
  if (!Number.isInteger(input.quantity) || input.quantity <= 0) {
    return null;
  }

  const unitPriceIdr = await port.findUnitPriceIdr(input.productId);
  if (unitPriceIdr === null || !Number.isInteger(unitPriceIdr)) {
    return null;
  }

  const subtotalIdr = unitPriceIdr * input.quantity;
  const quote = getPaymentStrategy(input.method).quote(subtotalIdr);

  return {
    productId: input.productId,
    quantity: input.quantity,
    method: quote.method,
    subtotalIdr,
    adminFeeIdr: quote.adminFeeIdr,
    totalIdr: subtotalIdr + quote.adminFeeIdr,
    expiryMinutes: quote.expiryMinutes,
  };
}
