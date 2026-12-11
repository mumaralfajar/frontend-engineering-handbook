// File: src/webhook-validator.ts
export type ChannelPayload =
  | { readonly channel: 'qris'; readonly qrisReference: string; readonly amountIdr: number }
  | { readonly channel: 'va'; readonly bankCode: 'BCA' | 'BRI'; readonly vaNumber: string }
  | { readonly channel: 'card'; readonly last4: string; readonly authorized: boolean };

export class WebhookValidationError extends Error {
  readonly code: 'INVALID_SIGNATURE' | 'INVALID_PAYLOAD';

  constructor(code: 'INVALID_SIGNATURE' | 'INVALID_PAYLOAD', message: string) {
    super(message);
    this.name = 'WebhookValidationError';
    this.code = code;
  }
}

export function assertValidSignature(signature: unknown): asserts signature is string {
  if (
    typeof signature !== 'string' ||
    !signature.startsWith('sig_v1_') ||
    signature.length < 16 ||
    /\s/.test(signature)
  ) {
    throw new WebhookValidationError('INVALID_SIGNATURE', 'Header tanda tangan webhook tidak valid.');
  }
}

function assertNever(value: never): never {
  throw new WebhookValidationError('INVALID_PAYLOAD', `Kanal tidak dikenal: ${String(value)}`);
}

export function processChannelWebhook(signature: unknown, payload: ChannelPayload): string {
  assertValidSignature(signature);

  switch (payload.channel) {
    case 'qris':
      if (payload.qrisReference.trim().length === 0) {
        throw new WebhookValidationError('INVALID_PAYLOAD', 'Referensi QRIS wajib diisi.');
      }
      if (!Number.isInteger(payload.amountIdr) || payload.amountIdr <= 0) {
        throw new WebhookValidationError('INVALID_PAYLOAD', 'Nominal QRIS harus integer positif.');
      }
      return `QRIS ${payload.qrisReference.trim()} diterima`;
    case 'va':
      if (payload.vaNumber.trim().length === 0) {
        throw new WebhookValidationError('INVALID_PAYLOAD', 'Nomor VA wajib diisi.');
      }
      return `VA ${payload.bankCode} ${payload.vaNumber.trim()} aktif`;
    case 'card':
      if (!/^\d{4}$/.test(payload.last4)) {
        throw new WebhookValidationError('INVALID_PAYLOAD', 'Empat digit terakhir kartu tidak valid.');
      }
      if (!payload.authorized) {
        throw new WebhookValidationError('INVALID_PAYLOAD', 'Otorisasi kartu ditolak.');
      }
      return `Kartu ****${payload.last4} terotorisasi`;
    default:
      return assertNever(payload);
  }
}

export function classifyError(err: unknown): string {
  if (err instanceof WebhookValidationError) {
    return `${err.code}: ${err.message}`;
  }
  if (err instanceof Error) {
    return `SYSTEM_ERROR: ${err.message}`;
  }
  return 'UNKNOWN_ERROR';
}
