// File: src/branded-types.ts
declare const __brand: unique symbol;

export type Brand<TValue, TName extends string> = TValue & {
  readonly [__brand]: TName;
};

export type CustomerId = Brand<string, 'CustomerId'>;
export type OrderId = Brand<string, 'OrderId'>;
export type IdrAmount = Brand<number, 'IdrAmount'>;

export interface CustomerRecord {
  readonly id: CustomerId;
  readonly fullName: string;
  readonly email: string;
  readonly tier: 'reguler' | 'prioritas';
  readonly createdAtIso: string;
}

export type CustomerSummary = Pick<CustomerRecord, 'id' | 'fullName' | 'tier'>;
export type CustomerCreateInput = Omit<CustomerRecord, 'id' | 'createdAtIso'>;
export type CustomerPatchInput = Partial<CustomerCreateInput>;
export type RequiredCustomerPatch = Required<CustomerPatchInput>;

export type FieldValidationMap<T> = {
  readonly [K in keyof T]: boolean;
};

export type EventHandlerMap<TEvents extends Record<string, unknown>> = {
  readonly [K in keyof TEvents as `on${Capitalize<string & K>}`]?: (payload: TEvents[K]) => void;
};

export type UnwrapPromise<T> = T extends Promise<infer U> ? U : T;

export function createCustomerId(raw: string): CustomerId {
  const trimmed = raw.trim();
  if (!/^CUS-\d{4,}$/.test(trimmed)) {
    throw new TypeError(`Format CustomerId tidak valid: "${raw}" (contoh: CUS-1001).`);
  }
  return trimmed as CustomerId;
}

export function createOrderId(raw: string): OrderId {
  const trimmed = raw.trim();
  if (!/^ORD-\d{4,}$/.test(trimmed)) {
    throw new TypeError(`Format OrderId tidak valid: "${raw}" (contoh: ORD-2026).`);
  }
  return trimmed as OrderId;
}

export function createIdrAmount(amount: number): IdrAmount {
  if (!Number.isInteger(amount) || amount < 0) {
    throw new RangeError('Nominal IdrAmount harus bilangan bulat Rupiah >= 0.');
  }
  return amount as IdrAmount;
}

export function addIdrAmounts(a: IdrAmount, b: IdrAmount): IdrAmount {
  return createIdrAmount(a + b);
}

export function formatReceiptLine(
  customerId: CustomerId,
  orderId: OrderId,
  total: IdrAmount,
): string {
  const formatted = new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(total);
  return `${customerId} · ${orderId} · ${formatted}`;
}

export function toCustomerSummary(record: Readonly<CustomerRecord>): CustomerSummary {
  return {
    id: record.id,
    fullName: record.fullName,
    tier: record.tier,
  };
}

export function applyCustomerPatch(
  record: Readonly<CustomerRecord>,
  patch: Readonly<CustomerPatchInput>,
): CustomerRecord {
  return {
    ...record,
    ...patch,
  };
}
