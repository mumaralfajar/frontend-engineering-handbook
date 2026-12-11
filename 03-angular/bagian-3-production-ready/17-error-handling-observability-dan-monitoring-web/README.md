<!-- kerangka:stub -->
# Modul 17 · Error handling, observability & monitoring web

> **Track:** Angular (TypeScript 6 · Signals/Zoneless) · **Bagian III:** Production-ready · **Estimasi:** ±4 jam · **Status:** Belum ditulis (Fase 4)

Halaman ini masih kerangka. Isi lengkapnya ditulis pada Fase 4 mengikuti [template modul](../../../_template/README-modul.md) dan [panduan penulisan](../../../PANDUAN-PENULISAN.md).

## Cakupan yang direncanakan

- Global ErrorHandler kustom + HttpInterceptorFn terpusat untuk logging terstruktur & retry UX
- Propagasi header W3C traceparent dan X-Correlation-Id ke API perbankan Spring Boot
- Integrasi OpenTelemetry Web + Sentry Angular serta pelacakan Web Vitals ke otel-lgtm Grafana
- Legacy Bridge: menangkap error secara senyap di subscribe() tanpa handler error terpusat

---

← [16 · End-to-end testing, visual regression & CI gates](../16-end-to-end-testing-visual-regression-dan-ci-gates/README.md) · [Bagian III](../README.md) · [Silabus](../../../SILABUS.md) · [18 · Arsitektur folder, Feature-Sliced Design & boundaries](../../bagian-4-arsitektur-skala-besar/18-arsitektur-folder-feature-sliced-design-dan-boundaries/README.md) →
