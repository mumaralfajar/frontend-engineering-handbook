// File: src/optimistic-queue-item.tsx
import { startTransition, useOptimistic, useState } from 'react';

export function OptimisticQueueItem({
  onCheckin,
}: {
  onCheckin: () => Promise<boolean>;
}) {
  const [status, setStatus] = useState<'MENUNGGU' | 'CHECKIN'>('MENUNGGU');
  const [optimisticStatus, setOptimisticStatus] = useOptimistic(status);

  function trigger() {
    startTransition(async () => {
      setOptimisticStatus('CHECKIN');
      const ok = await onCheckin();
      if (ok) {
        setStatus('CHECKIN');
      }
    });
  }

  return (
    <div>
      <p data-testid="opt-status">{optimisticStatus}</p>
      <button type="button" onClick={trigger}>
        Check-in cepat
      </button>
    </div>
  );
}
