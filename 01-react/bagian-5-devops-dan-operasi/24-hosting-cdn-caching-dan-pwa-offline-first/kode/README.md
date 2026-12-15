# Kode Modul 24 — Hosting, CDN Caching & PWA Offline-First

Proyek referensi AntreRapi untuk aturan caching CDN (`immutable` untuk aset ber-hash, `no-cache` untuk `index.html` dan `sw.js`, `no-store` untuk `/env.js`), pemulihan `ChunkLoadError`, konfigurasi routing Workbox, dan antrean check-in offline di IndexedDB dengan sinkronisasi idempoten.

## Struktur Berkas

- [public/manifest.webmanifest](public/manifest.webmanifest) — Web App Manifest PWA AntreRapi (`standalone`).
- [src/cdn/cache-headers.ts](src/cdn/cache-headers.ts) — Pemetaan `Cache-Control` per jenis berkas dan detektor bug cache legacy.
- [src/pwa/chunk-recovery.ts](src/pwa/chunk-recovery.ts) — Penanganan `ChunkLoadError` dengan guard `sessionStorage` agar reload terjadi maksimal satu kali.
- [src/pwa/workbox-config.ts](src/pwa/workbox-config.ts) — Aturan strategi Workbox (`NetworkOnly`, `NetworkFirst`, `StaleWhileRevalidate`, `CacheFirst`).
- [src/pwa/offline-checkin-queue.ts](src/pwa/offline-checkin-queue.ts) — Antrean check-in offline berbasis IndexedDB (dengan fallback memori saat environment headless).

## Cara Menjalankan

```powershell
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run build
pnpm test
.\uji.ps1
```
