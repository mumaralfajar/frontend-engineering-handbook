// File: src/demo.ts
import {
  PAYMENT_CHANNELS,
  computeChannelFeeIdr,
  describeSettlementMode,
} from './config-tokens.ts';
import {
  createNotificationInput,
  parseWebhookPayload,
  renderNotificationText,
  summarizeWebhookEvent,
} from './narrowing.ts';

const fee = computeChannelFeeIdr('qris', 250_000);
console.log(`${PAYMENT_CHANNELS.qris.label}: biaya Rp ${fee}`);
console.log('Settlement QRIS:', describeSettlementMode(PAYMENT_CHANNELS.qris.settlementMode));

const event = parseWebhookPayload(
  JSON.stringify({ type: 'payment.received', orderId: 'ORD-2026-001', amountIdr: 250_000 }),
);
console.log('Event ter-narrow:', summarizeWebhookEvent(event));

const notif = createNotificationInput('Transaksi Berhasil', '2026-05-01T08:00:00Z', 'Via QRIS');
console.log(renderNotificationText(notif));
