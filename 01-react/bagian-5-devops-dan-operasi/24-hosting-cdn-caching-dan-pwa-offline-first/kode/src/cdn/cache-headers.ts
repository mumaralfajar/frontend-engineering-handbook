// File: src/cdn/cache-headers.ts
export interface CachePolicy {
  readonly pathPattern: string;
  readonly cacheControl: string;
  readonly rationale: string;
}

export function getCachePolicyForAsset(pathname: string): CachePolicy {
  if (pathname === '/env.js') {
    return {
      pathPattern: '/env.js',
      cacheControl: 'no-store, no-cache, must-revalidate, max-age=0',
      rationale: 'Konfigurasi runtime container harus selalu diambil segar tanpa pernah disimpan di cache.',
    };
  }

  if (pathname === '/sw.js' || /^\/workbox-[^/]+\.js$/.test(pathname)) {
    return {
      pathPattern: '/sw.js',
      cacheControl: 'no-cache, max-age=0, must-revalidate',
      rationale: 'Skrip Service Worker wajib selalu divalidasi ulang agar pembaruan PWA tidak macet.',
    };
  }

  if (pathname === '/' || pathname === '/index.html' || !pathname.includes('.')) {
    return {
      pathPattern: '/index.html',
      cacheControl: 'no-cache, must-revalidate',
      rationale: 'Dokumen HTML selalu divalidasi ke origin agar menunjuk hash JS/CSS rilis terbaru.',
    };
  }

  if (pathname.startsWith('/assets/')) {
    return {
      pathPattern: '/assets/*',
      cacheControl: 'public, max-age=31536000, immutable',
      rationale: 'Aset Vite memiliki content-hash unik sehingga aman di-cache di CDN dan browser selama 1 tahun.',
    };
  }

  return {
    pathPattern: pathname,
    cacheControl: 'public, max-age=3600, must-revalidate',
    rationale: 'Aset non-hashed memakai TTL singkat agar pembaruan ikon atau manifest cepat terlihat.',
  };
}

export function diagnoseLegacyCacheHeader(pathname: string, cacheControlHeader: string): string | null {
  if ((pathname === '/' || pathname === '/index.html') && /immutable|max-age=31536000/i.test(cacheControlHeader)) {
    return 'Bahaya: index.html di-cache permanen; pengguna akan terjebak di versi lama dan memicu ChunkLoadError.';
  }
  if (pathname === '/sw.js' && /max-age=31536000/i.test(cacheControlHeader)) {
    return 'Bahaya: sw.js di-cache terlalu lama sehingga Service Worker baru tidak pernah aktif.';
  }
  return null;
}
