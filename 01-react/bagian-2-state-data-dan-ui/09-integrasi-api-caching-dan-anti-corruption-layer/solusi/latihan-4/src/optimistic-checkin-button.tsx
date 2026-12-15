// File: src/optimistic-checkin-button.tsx
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

const KEY = ['single-booking', 'AR-102'] as const;

export function OptimisticCheckinButton() {
  const client = useQueryClient();
  const [conflictMsg, setConflictMsg] = useState<string | null>(null);

  const query = useQuery({
    queryKey: KEY,
    queryFn: async () => {
      const res = await fetch('https://api.antrerapi.test/slot/AR-102');
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      return (await res.json()) as { status: string };
    },
  });

  const mutation = useMutation({
    mutationFn: async () => {
      const res = await fetch('https://api.antrerapi.test/slot/AR-102/checkin', {
        method: 'POST',
      });
      if (!res.ok) {
        const err = (await res.json()) as { detail: string };
        throw new Error(err.detail);
      }
      return (await res.json()) as { status: string };
    },
    onMutate: async () => {
      setConflictMsg(null);
      await client.cancelQueries({ queryKey: KEY });
      const prev = client.getQueryData<{ status: string }>(KEY);
      client.setQueryData(KEY, { status: 'CHECKIN' });
      return { prev };
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.prev) {
        client.setQueryData(KEY, ctx.prev);
      }
      setConflictMsg(err instanceof Error ? err.message : 'Gagal');
    },
  });

  return (
    <div>
      <p data-testid="slot-status">{query.data?.status ?? '...'}</p>
      <button
        type="button"
        disabled={mutation.isPending}
        onClick={() => mutation.mutate()}
      >
        Check-in
      </button>
      {conflictMsg ? <p role="alert">{conflictMsg}</p> : null}
    </div>
  );
}
