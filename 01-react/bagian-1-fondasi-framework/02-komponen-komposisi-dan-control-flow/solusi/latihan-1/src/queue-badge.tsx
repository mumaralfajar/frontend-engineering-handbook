// File: src/queue-badge.tsx
export interface QueueBadgeProps {
  readonly outletName: string;
  readonly pendingCount: number;
}

export function QueueBadge({ outletName, pendingCount }: QueueBadgeProps) {
  return (
    <div data-testid="queue-header">
      <span>{outletName}</span>
      {pendingCount > 0 ? <strong data-testid="badge">{pendingCount} menunggu</strong> : null}
    </div>
  );
}
