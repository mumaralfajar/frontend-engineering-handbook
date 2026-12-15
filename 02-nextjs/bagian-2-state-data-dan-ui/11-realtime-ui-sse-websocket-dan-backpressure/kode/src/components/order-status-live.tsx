// File: src/components/order-status-live.tsx
'use client';

import { useEffect, useState } from 'react';

export interface OrderStreamSubscription {
  close: () => void;
}

export type OrderStreamConnector = (
  orderId: string,
  onStatus: (status: string) => void,
) => OrderStreamSubscription;

const defaultConnector: OrderStreamConnector = (orderId, onStatus) => {
  const source = new EventSource(`/api/orders/${encodeURIComponent(orderId)}/stream`);
  source.addEventListener('qris-status', (ev) => {
    const parsed = JSON.parse((ev as MessageEvent<string>).data) as { status: string };
    onStatus(parsed.status);
  });
  return {
    close: () => source.close(),
  };
};

export function OrderStatusLive({
  orderId,
  connectStream = defaultConnector,
  onTerminalSync,
}: {
  orderId: string;
  connectStream?: OrderStreamConnector;
  onTerminalSync?: () => void;
}) {
  const [status, setStatus] = useState('WAITING_PAYMENT');

  useEffect(() => {
    const sub = connectStream(orderId, (nextStatus) => {
      setStatus(nextStatus);
      if (nextStatus === 'PAID') {
        onTerminalSync?.();
      }
    });
    return () => sub.close();
  }, [orderId, connectStream, onTerminalSync]);

  return (
    <section aria-live="polite" data-testid="live-qris-status">
      <p>Order {orderId} · Status QRIS: {status}</p>
    </section>
  );
}
