// File: src/pure-queue-counter.tsx
export interface QueueItem {
  readonly id: string;
  readonly customerName: string;
  readonly waiting: boolean;
}

export interface PureQueueCounterProps {
  readonly outletName: string;
  readonly items: readonly QueueItem[];
}

export function PureQueueCounter({ outletName, items }: PureQueueCounterProps) {
  const waitingCount = items.filter((item) => item.waiting).length;

  return (
    <section aria-label={`Antrean ${outletName}`}>
      <h2>{outletName}</h2>
      <p data-testid="waiting-count">Menunggu: {waitingCount}</p>
      <ol>
        {items.map((item, idx) => (
          <li key={item.id}>
            #{idx + 1} · {item.customerName}
          </li>
        ))}
      </ol>
    </section>
  );
}
