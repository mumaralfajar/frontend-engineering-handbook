// File: src/layer-direction.ts
export type LayerName = 'app' | 'pages' | 'widgets' | 'features' | 'entities' | 'shared';

const RANK: Record<LayerName, number> = {
  shared: 0,
  entities: 1,
  features: 2,
  widgets: 3,
  pages: 4,
  app: 5,
};

export function checkLayerDirection(fromLayer: LayerName, toLayer: LayerName): boolean {
  return RANK[fromLayer] > RANK[toLayer];
}
