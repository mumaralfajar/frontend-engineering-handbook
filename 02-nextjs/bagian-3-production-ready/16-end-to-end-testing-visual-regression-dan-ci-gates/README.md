<!-- kerangka:stub -->
# Modul 16 · End-to-end testing, visual regression & CI gates

> **Track:** Next.js (TypeScript 7 · App Router) · **Bagian III:** Production-ready · **Estimasi:** ±5 jam · **Status:** Belum ditulis (Fase 4)

Halaman ini masih kerangka. Isi lengkapnya ditulis pada Fase 4 mengikuti [template modul](../../../_template/README-modul.md) dan [panduan penulisan](../../../PANDUAN-PENULISAN.md).

## Cakupan yang direncanakan

- Menjalankan Playwright melawan build production sesungguhnya (next build && next start)
- Menguji end-to-end Server Actions, redirect proxy.ts, header caching, dan SSR HTML status code (200/404)
- Audit otomatis Lighthouse/Web Vitals dan pemantauan ukuran First Load Client JS per route
- Legacy Bridge: pengujian SSR manual tanpa verifikasi hydration error di console browser

---

← [15 · Testing piramida: unit, komponen & integrasi](../15-testing-piramida-unit-komponen-dan-integrasi/README.md) · [Bagian III](../README.md) · [Silabus](../../../SILABUS.md) · [17 · Error handling, observability & monitoring web](../17-error-handling-observability-dan-monitoring-web/README.md) →
