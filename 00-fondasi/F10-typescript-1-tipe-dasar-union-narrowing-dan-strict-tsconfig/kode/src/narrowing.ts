// File: src/narrowing.ts
import { assertNever } from './config-tokens.ts';

export interface PaymentReceivedEvent {
  readonly type: 'payment.received';
  readonly orderId: string;
  readonly amountIdr: number;
}

export interface RefundIssuedEvent {
  readonly type: 'refund.issued';
  readonly orderId: string;
  readonly reason: string;
}

export type WebhookEvent = PaymentReceivedEvent | RefundIssuedEvent;

export interface NotificationInput {
  readonly title: string;
  readonly timestampIso: string;
  readonly subtitle?: string;
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function assertNonEmptyString(value: unknown, fieldName: string): asserts value is string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new TypeError(`Field "${fieldName}" wajib berupa string non-kosong.`);
  }
}

export function isWebhookEvent(value: unknown): value is WebhookEvent {
  if (!isRecord(value)) return false;
  if (typeof value.orderId !== 'string' || value.orderId.trim().length === 0) return false;

  if (value.type === 'payment.received') {
    return typeof value.amountIdr === 'number' && Number.isInteger(value.amountIdr) && value.amountIdr > 0;
  }

  if (value.type === 'refund.issued') {
    return typeof value.reason === 'string' && value.reason.trim().length > 0;
  }

  return false;
}

export function parseWebhookPayload(rawJson: string): WebhookEvent {
  assertNonEmptyString(rawJson, 'rawJson');
  const parsed: unknown = JSON.parse(rawJson);
  if (!isWebhookEvent(parsed)) {
    throw new TypeError('Payload webhook tidak memenuhi kontrak WebhookEvent.');
  }
  return parsed;
}

export function summarizeWebhookEvent(event: WebhookEvent): string {
  if (event.type === 'payment.received') {
    return `Pembayaran ${event.orderId} sebesar Rp ${event.amountIdr.toLocaleString('id-ID')}`;
  }
  if (event.type === 'refund.issued') {
    return `Refund ${event.orderId} karena ${event.reason}`;
  }
  return assertNever(event, 'WebhookEvent');
}

export function formatBoundaryError(err: unknown): string {
  if (err instanceof Error) {
    return err.message;
  }
  if (isRecord(err) && 'status' in err && typeof err.status === 'number') {
    const code = 'code' in err && typeof err.code === 'string' ? err.code : 'UNKNOWN_STATUS';
    return `HTTP ${err.status} (${code})`;
  }
  if (typeof err === 'string' && err.trim().length > 0) {
    return err;
  }
  return 'Terjadi error tak dikenal pada batas API.';
}

export function readChannelLabelAt(channels: readonly string[], index: number): string {
  const item = channels[index];
  if (item === undefined) {
    throw new RangeError(`Indeks kanal ${index} berada di luar jangkauan array.`);
  }
  return item.toUpperCase();
}

export function createNotificationInput(
  title: string,
  timestampIso: string,
  subtitle?: string,
): NotificationInput {
  assertNonEmptyString(title, 'title');
  assertNonEmptyString(timestampIso, 'timestampIso');

  if (subtitle !== undefined && subtitle.trim().length > 0) {
    return { title: title.trim(), timestampIso, subtitle: subtitle.trim() };
  }
  // Dengan exactOptionalPropertyTypes: true, properti opsional tidak boleh diset { subtitle: undefined }
  return { title: title.trim(), timestampIso };
}

export function renderNotificationText(input: NotificationInput): string {
  return input.subtitle !== undefined
    ? `[${input.timestampIso}] ${input.title} — ${input.subtitle}`
    : `[${input.timestampIso}] ${input.title}`;
}
