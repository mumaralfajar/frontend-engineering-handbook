// File: src/fsd-order.ts
export type FsdLayer = 'app' | 'features' | 'entities' | 'shared';

const RANK: Record<FsdLayer, number> = {
  app: 3,
  features: 2,
  entities: 1,
  shared: 0,
};

export function isAllowedLayerImport(from: FsdLayer, to: FsdLayer): boolean {
  return RANK[from] >= RANK[to];
}
