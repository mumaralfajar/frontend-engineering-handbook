<!-- kerangka:stub -->
# Modul 17 · Error handling, observability & monitoring web

> **Track:** React (TypeScript 7 · Vite 8) · **Bagian III:** Production-ready · **Estimasi:** ±4 jam · **Status:** Belum ditulis (Fase 4)

Halaman ini masih kerangka. Isi lengkapnya ditulis pada Fase 4 mengikuti [template modul](../../../_template/README-modul.md) dan [panduan penulisan](../../../PANDUAN-PENULISAN.md).

## Cakupan yang direncanakan

- Error Boundaries (react-error-boundary) per widget agar satu error tidak memicu White Screen total
- Global unhandledrejection capture & pelaporan ke Sentry dengan source maps aman (hidden dari user)
- OpenTelemetry Browser: menyuntikkan header traceparent W3C ke API backend + merekam RUM Core Web Vitals
- Legacy Bridge: class getDerivedStateFromError manual tanpa fallback recovery tombol retry

---

← [16 · End-to-end testing, visual regression & CI gates](../16-end-to-end-testing-visual-regression-dan-ci-gates/README.md) · [Bagian III](../README.md) · [Silabus](../../../SILABUS.md) · [18 · Arsitektur folder, Feature-Sliced Design & boundaries](../../bagian-4-arsitektur-skala-besar/18-arsitektur-folder-feature-sliced-design-dan-boundaries/README.md) →
