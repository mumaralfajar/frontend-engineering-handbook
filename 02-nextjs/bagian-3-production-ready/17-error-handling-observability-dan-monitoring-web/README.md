<!-- kerangka:stub -->
# Modul 17 · Error handling, observability & monitoring web

> **Track:** Next.js (TypeScript 7 · App Router) · **Bagian III:** Production-ready · **Estimasi:** ±4 jam · **Status:** Belum ditulis (Fase 4)

Halaman ini masih kerangka. Isi lengkapnya ditulis pada Fase 4 mengikuti [template modul](../../../_template/README-modul.md) dan [panduan penulisan](../../../PANDUAN-PENULISAN.md).

## Cakupan yang direncanakan

- Hirarki pemulihan error App Router: error.tsx, global-error.tsx, not-found.tsx, dan reset()
- Next.js instrumentation.ts + OpenTelemetry bawaan untuk menghubungkan trace Server Components ↔ Backend
- Integrasi Sentry dual-side (Server error, Edge/Proxy error, Client browser) + Web Vitals telemetry
- Legacy Bridge: halaman _error.tsx statis di Pages Router lama

---

← [16 · End-to-end testing, visual regression & CI gates](../16-end-to-end-testing-visual-regression-dan-ci-gates/README.md) · [Bagian III](../README.md) · [Silabus](../../../SILABUS.md) · [18 · Arsitektur folder, Feature-Sliced Design & boundaries](../../bagian-4-arsitektur-skala-besar/18-arsitektur-folder-feature-sliced-design-dan-boundaries/README.md) →
