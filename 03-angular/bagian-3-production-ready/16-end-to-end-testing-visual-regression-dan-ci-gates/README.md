<!-- kerangka:stub -->
# Modul 16 · End-to-end testing, visual regression & CI gates

> **Track:** Angular (TypeScript 6 · Signals/Zoneless) · **Bagian III:** Production-ready · **Estimasi:** ±5 jam · **Status:** Belum ditulis (Fase 4)

Halaman ini masih kerangka. Isi lengkapnya ditulis pada Fase 4 mengikuti [template modul](../../../_template/README-modul.md) dan [panduan penulisan](../../../PANDUAN-PENULISAN.md).

## Cakupan yang direncanakan

- Playwright melawan production build Angular (ng build & server preview) pada alur maker-checker FinCore
- Menegakkan budget ukuran bundle langsung lewat angular.json (budgets: initial, anyComponentStyle)
- Coverage gate Vitest dan audit WCAG otomatis dengan axe-core di setiap PR
- Legacy Bridge: migrasi Protractor lama ke Playwright modern

---

← [15 · Testing piramida: unit, komponen & integrasi](../15-testing-piramida-unit-komponen-dan-integrasi/README.md) · [Bagian III](../README.md) · [Silabus](../../../SILABUS.md) · [17 · Error handling, observability & monitoring web](../17-error-handling-observability-dan-monitoring-web/README.md) →
