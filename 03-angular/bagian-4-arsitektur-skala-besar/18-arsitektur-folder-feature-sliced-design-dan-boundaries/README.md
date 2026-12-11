<!-- kerangka:stub -->
# Modul 18 · Arsitektur folder, Feature-Sliced Design & boundaries

> **Track:** Angular (TypeScript 6 · Signals/Zoneless) · **Bagian IV:** Arsitektur skala besar · **Estimasi:** ±5 jam · **Status:** Belum ditulis (Fase 5)

Halaman ini masih kerangka. Isi lengkapnya ditulis pada Fase 5 mengikuti [template modul](../../../_template/README-modul.md) dan [panduan penulisan](../../../PANDUAN-PENULISAN.md).

## Cakupan yang direncanakan

- Arsitektur modular enterprise Angular: feature, data-access, ui, dan util libraries per domain
- Menegakkan dependency graph searah otomatis memakai @nx/enforce-module-boundaries
- Disiplin barrel file agar tidak mematahkan tree-shaking atau memicu circular dependency
- Legacy Bridge: CoreModule/SharedModule raksasa di arsitektur NgModule lama menjadi feature libs tipis

---

← [17 · Error handling, observability & monitoring web](../../bagian-3-production-ready/17-error-handling-observability-dan-monitoring-web/README.md) · [Bagian IV](../README.md) · [Silabus](../../../SILABUS.md) · [19 · Design patterns & clean architecture di frontend](../19-design-patterns-dan-clean-architecture-di-frontend/README.md) →
