// File: src/app/store/mutation-feed.store.ts
import { computed } from '@angular/core';
import {
  patchState,
  signalStore,
  withComputed,
  withMethods,
  withState,
} from '@ngrx/signals';
import type { MutationEvent } from '../core/mutation-stream.service';

export interface MutationFeedState {
  readonly items: readonly MutationEvent[];
  readonly batchUpdateCount: number;
}

const initialState: MutationFeedState = {
  items: [],
  batchUpdateCount: 0,
};

export const MutationFeedStore = signalStore(
  { providedIn: 'root' },
  withState(initialState),
  withComputed(({ items }) => ({
    totalCount: computed(() => items().length),
    lastSequenceNo: computed(() => {
      const list = items();
      return list.length === 0 ? 0 : list[list.length - 1]!.sequenceNo;
    }),
  })),
  withMethods((store) => ({
    loadSnapshot(snapshot: readonly MutationEvent[]): void {
      const sorted = [...snapshot].sort((a, b) => a.sequenceNo - b.sequenceNo);
      patchState(store, { items: sorted, batchUpdateCount: 1 });
    },

    ingestBatch(batch: readonly MutationEvent[]): void {
      if (batch.length === 0) return;
      const seen = new Set(store.items().map((m) => m.sequenceNo));
      const fresh = batch.filter((m) => !seen.has(m.sequenceNo));
      if (fresh.length === 0) return;
      const merged = [...store.items(), ...fresh].sort(
        (a, b) => a.sequenceNo - b.sequenceNo
      );
      patchState(store, {
        items: merged,
        batchUpdateCount: store.batchUpdateCount() + 1,
      });
    },
  }))
);
