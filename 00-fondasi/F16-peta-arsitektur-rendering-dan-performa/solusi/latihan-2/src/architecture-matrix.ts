// File: src/architecture-matrix.ts
export type ArchitecturePattern = 'CSR' | 'SSG' | 'ISR' | 'SSR' | 'Streaming SSR' | 'PPR';

export interface RouteRequirement {
  readonly isAuthenticatedOnly: boolean;
  readonly requiresSeo: boolean;
  readonly contentFreshness: 'static' | 'periodic' | 'per-request';
  readonly mixesFastShellAndSlowData: boolean;
}

export interface TrackImplementationGuide {
  readonly pattern: ArchitecturePattern;
  readonly react19: string;
  readonly nextjs16: string;
  readonly angular22: string;
}

const GUIDE_MAP: Readonly<Record<ArchitecturePattern, TrackImplementationGuide>> = {
  CSR: {
    pattern: 'CSR',
    react19: 'Vite 8 SPA + React Router lazy routes',
    nextjs16: 'Client Component terisolasi di balik sesi login',
    angular22: 'Standalone SPA + Zoneless Change Detection',
  },
  SSG: {
    pattern: 'SSG',
    react19: 'Static HTML export dari build prerender CDN',
    nextjs16: 'App Router Server Component statis saat build',
    angular22: 'Angular static pre-rendering ke CDN',
  },
  ISR: {
    pattern: 'ISR',
    react19: 'Vite SPA + cache CDN edge dengan revalidate header',
    nextjs16: 'Directive use cache dengan cacheLife berkala',
    angular22: 'SSR di belakang CDN stale-while-revalidate',
  },
  SSR: {
    pattern: 'SSR',
    react19: 'Server streaming / Node SSR per request',
    nextjs16: 'Dynamic Server Component per request',
    angular22: 'Angular SSR dengan Event Replay & Hydration penuh',
  },
  'Streaming SSR': {
    pattern: 'Streaming SSR',
    react19: 'React 19 renderToReadableStream + Suspense',
    nextjs16: 'App Router Suspense + loading.tsx bertahap',
    angular22: 'SSR + blok @defer Incremental Hydration',
  },
  PPR: {
    pattern: 'PPR',
    react19: 'Shell statis CDN + partial dynamic islands',
    nextjs16: 'Shell statis ter-cache + lubang Suspense dinamis',
    angular22: 'Shell pre-rendered + @defer ter-hydrate selektif',
  },
};

export function selectTrackArchitecture(req: RouteRequirement): TrackImplementationGuide {
  if (req.isAuthenticatedOnly && !req.requiresSeo && !req.mixesFastShellAndSlowData) {
    return GUIDE_MAP.CSR;
  }
  if (!req.isAuthenticatedOnly && req.contentFreshness === 'static') {
    return GUIDE_MAP.SSG;
  }
  if (!req.isAuthenticatedOnly && req.contentFreshness === 'periodic' && !req.mixesFastShellAndSlowData) {
    return GUIDE_MAP.ISR;
  }
  if (req.requiresSeo && req.mixesFastShellAndSlowData && req.contentFreshness === 'per-request') {
    return req.isAuthenticatedOnly ? GUIDE_MAP['Streaming SSR'] : GUIDE_MAP.PPR;
  }
  if (req.mixesFastShellAndSlowData) {
    return GUIDE_MAP['Streaming SSR'];
  }
  return GUIDE_MAP.SSR;
}
