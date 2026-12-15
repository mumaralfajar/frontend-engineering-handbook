// File: src/hydration-planner.ts
export type HydrationMode = 'server-only' | 'immediate' | 'on-interaction' | 'on-viewport';

export interface IslandDescriptor {
  readonly id: string;
  readonly aboveTheFold: boolean;
  readonly requiresClientEvents: boolean;
  readonly jsGzipKb: number;
}

export interface HydrationPlanItem {
  readonly id: string;
  readonly mode: HydrationMode;
  readonly initialBlockingKb: number;
}

export function planIncrementalHydration(islands: readonly IslandDescriptor[]): {
  readonly items: readonly HydrationPlanItem[];
  readonly immediateLoadKb: number;
  readonly deferredLoadKb: number;
} {
  let immediateLoadKb = 0;
  let deferredLoadKb = 0;

  const items: HydrationPlanItem[] = islands.map((island) => {
    if (!Number.isFinite(island.jsGzipKb) || island.jsGzipKb < 0) {
      throw new RangeError(`Ukuran JS island "${island.id}" tidak valid.`);
    }

    let mode: HydrationMode;
    if (!island.requiresClientEvents) {
      mode = 'server-only';
    } else if (island.aboveTheFold && island.jsGzipKb <= 35) {
      mode = 'immediate';
    } else if (!island.aboveTheFold) {
      mode = 'on-viewport';
    } else {
      mode = 'on-interaction';
    }

    const initialBlockingKb = mode === 'immediate' ? island.jsGzipKb : 0;
    if (mode === 'immediate') {
      immediateLoadKb += island.jsGzipKb;
    } else if (mode === 'on-viewport' || mode === 'on-interaction') {
      deferredLoadKb += island.jsGzipKb;
    }

    return {
      id: island.id,
      mode,
      initialBlockingKb,
    };
  });

  return {
    items,
    immediateLoadKb: Number(immediateLoadKb.toFixed(2)),
    deferredLoadKb: Number(deferredLoadKb.toFixed(2)),
  };
}
