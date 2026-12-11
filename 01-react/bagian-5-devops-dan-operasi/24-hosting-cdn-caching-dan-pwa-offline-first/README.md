<!-- kerangka:stub -->
# Modul 24 · Hosting, CDN caching & PWA / offline-first

> **Track:** React (TypeScript 7 · Vite 8) · **Bagian V:** DevOps & operasi · **Estimasi:** ±5 jam · **Status:** Belum ditulis (Fase 6)

Halaman ini masih kerangka. Isi lengkapnya ditulis pada Fase 6 mengikuti [template modul](../../../_template/README-modul.md) dan [panduan penulisan](../../../PANDUAN-PENULISAN.md).

## Cakupan yang direncanakan

- Aturan emas CDN caching untuk SPA: Cache-Control: immutable max-age=1 tahun untuk hashed JS/CSS, no-cache untuk index.html
- Opsi deployment: Nginx/Cloudflare/Vercel/Object Storage + CDN dan penanganan ChunkLoadError pasca-deploy
- PWA & Offline-First AntreRapi dengan Workbox + antrean mutasi check-in di IndexedDB saat sinyal putus
- Legacy Bridge: Service Worker kustom penuh bug yang men-cache index.html selamanya sehingga user terjebak versi lama

---

← [23 · CI/CD, supply chain security & feature flags](../23-cicd-supply-chain-security-dan-feature-flags/README.md) · [Bagian V](../README.md) · [Silabus](../../../SILABUS.md) · [25 · Internationalization (i18n), format Indonesia & multi-timezone](../../bagian-6-integrasi-dan-topik-khusus/25-internationalization-format-indonesia-dan-multi-timezone/README.md) →
