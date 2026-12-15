// File: src/rendering-advisor.ts
export type RenderingStrategy = 'CSR' | 'SSG' | 'ISR' | 'SSR' | 'Streaming SSR' | 'PPR';

export interface PageWorkloadProfile {
  readonly routeName: string;
  readonly needsSeo: boolean;
  readonly personalizedPerUser: boolean;
  readonly mutationRate: 'static' | 'hourly' | 'realtime';
  readonly hasSlowDataSection: boolean;
}

export interface FrameworkTrackMapping {
  readonly strategy: RenderingStrategy;
  readonly react19Vite8: string;
  readonly nextjs16AppRouter: string;
  readonly angular22: string;
}

export interface RenderingRecommendation {
  readonly routeName: string;
  readonly strategy: RenderingStrategy;
  readonly rationale: string;
  readonly trackMapping: FrameworkTrackMapping;
}

const TRACK_MAPPING: Readonly<Record<RenderingStrategy, FrameworkTrackMapping>> = {
  CSR: {
    strategy: 'CSR',
    react19Vite8: 'Vite 8 SPA + React 19 createRoot + lazy route splitting',
    nextjs16AppRouter: 'Client Component terisolasi di balik rute terautentikasi',
    angular22: 'SPA Standalone Components + Zoneless Change Detection',
  },
  SSG: {
    strategy: 'SSG',
    react19Vite8: 'Vite prerender plugin / aset statis ke CDN saat build',
    nextjs16AppRouter: 'Server Component statis bawaan tanpa dynamic request data',
    angular22: 'Pre-rendering (SSG) via Angular build output statis',
  },
  ISR: {
    strategy: 'ISR',
    react19Vite8: 'Tidak bawaan di Vite SPA; butuh layer cache CDN / edge worker',
    nextjs16AppRouter: 'Directive use cache dengan cacheLife atau revalidateTag',
    angular22: 'SSR di balik CDN edge cache Stale-While-Revalidate',
  },
  SSR: {
    strategy: 'SSR',
    react19Vite8: 'Render server Express/Fastify memakai renderToPipeableStream',
    nextjs16AppRouter: 'Dynamic Server Component (membaca cookies/headers per request)',
    angular22: 'Angular SSR dengan Event Replay & DOM Hydration penuh',
  },
  'Streaming SSR': {
    strategy: 'Streaming SSR',
    react19Vite8: 'React 19 renderToReadableStream + Suspense boundary bertahap',
    nextjs16AppRouter: 'React Suspense / loading.tsx mengalirkan shell HTML lebih dulu',
    angular22: 'SSR + Incremental Hydration via blok @defer (on viewport/interaction)',
  },
  PPR: {
    strategy: 'PPR',
    react19Vite8: 'App shell statis di-cache + island dinamis melalui streaming worker',
    nextjs16AppRouter: 'Shell statis ter-cache + lubang Suspense dinamis per request',
    angular22: 'App shell pre-rendered + blok @defer ter-hydrate selektif di client',
  },
};

export function recommendRenderingStrategy(profile: PageWorkloadProfile): RenderingRecommendation {
  let strategy: RenderingStrategy;
  let rationale: string;

  if (!profile.personalizedPerUser && profile.mutationRate === 'static') {
    strategy = 'SSG';
    rationale = 'Konten publik stabil tanpa personalisasi paling efisien disajikan langsung dari CDN sebagai HTML statis.';
  } else if (!profile.personalizedPerUser && profile.mutationRate === 'hourly') {
    strategy = 'ISR';
    rationale = 'Katalog non-personal yang berubah berkala cocok di-cache statis lalu di-revalidate di latar belakang.';
  } else if (!profile.needsSeo && !profile.hasSlowDataSection) {
    strategy = 'CSR';
    rationale = 'Aplikasi internal terautentikasi tidak membutuhkan pengindeksan mesin pencari sehingga SPA CSR terasa ringan setelah muat awal.';
  } else if (profile.needsSeo && profile.hasSlowDataSection && profile.personalizedPerUser) {
    strategy = 'PPR';
    rationale = 'Shell katalog publik dapat disajikan instan sambil mengalirkan blok harga/keranjang personal melalui streaming.';
  } else if (profile.hasSlowDataSection) {
    strategy = 'Streaming SSR';
    rationale = 'Bagian halaman cepat tetap tampil seketika tanpa tertahan query lambat yang masih diproses server.';
  } else {
    strategy = 'SSR';
    rationale = 'Data per request yang serba cepat tetap membutuhkan HTML utuh sejak respons pertama untuk SEO dan FCP cepat.';
  }

  return {
    routeName: profile.routeName,
    strategy,
    rationale,
    trackMapping: TRACK_MAPPING[strategy],
  };
}
