// File: src/transfer-domain.ts
declare const __domainBrand: unique symbol;

export type DomainBrand<TValue, TTag extends string> = TValue & {
  readonly [__domainBrand]: TTag;
};

export type AccountId = DomainBrand<string, 'AccountId'>;
export type TransferId = DomainBrand<string, 'TransferId'>;
export type IdrAmount = DomainBrand<number, 'IdrAmount'>;

export interface TransferDraft {
  readonly sourceAccount: string;
  readonly targetAccount: string;
  readonly amountIdr: number;
}

export type FieldErrors<T> = {
  readonly [K in keyof T]?: string;
};

export function createAccountId(raw: string): AccountId {
  const cleaned = raw.trim();
  if (!/^ACC-\d{6}$/.test(cleaned)) {
    throw new TypeError(`AccountId tidak valid: "${raw}"`);
  }
  return cleaned as AccountId;
}

export function createTransferId(raw: string): TransferId {
  const cleaned = raw.trim();
  if (!/^TRF-\d{6,}$/.test(cleaned)) {
    throw new TypeError(`TransferId tidak valid: "${raw}"`);
  }
  return cleaned as TransferId;
}

export function createTransferAmount(amount: number): IdrAmount {
  if (!Number.isInteger(amount) || amount <= 0) {
    throw new RangeError('Nominal transfer harus bilangan bulat Rupiah > 0.');
  }
  return amount as IdrAmount;
}

export function executeTransferRecord(
  transferId: TransferId,
  fromAccount: AccountId,
  toAccount: AccountId,
  amount: IdrAmount,
): string {
  if (fromAccount === toAccount) {
    throw new RangeError('Rekening sumber dan tujuan tidak boleh sama.');
  }
  return `${transferId}: ${fromAccount} -> ${toAccount} (${amount} IDR)`;
}

export function validateTransferDraft(draft: Readonly<TransferDraft>): FieldErrors<TransferDraft> {
  const errors: { sourceAccount?: string; targetAccount?: string; amountIdr?: string } = {};
  if (!/^ACC-\d{6}$/.test(draft.sourceAccount.trim())) {
    errors.sourceAccount = 'Format rekening asal harus ACC-XXXXXX';
  }
  if (!/^ACC-\d{6}$/.test(draft.targetAccount.trim())) {
    errors.targetAccount = 'Format rekening tujuan harus ACC-XXXXXX';
  } else if (draft.sourceAccount.trim() === draft.targetAccount.trim()) {
    errors.targetAccount = 'Rekening tujuan tidak boleh sama dengan rekening asal';
  }
  if (!Number.isInteger(draft.amountIdr) || draft.amountIdr <= 0) {
    errors.amountIdr = 'Nominal transfer wajib integer positif';
  }
  return errors;
}
