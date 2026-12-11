<!-- kerangka:stub -->
# Modul 03 · Reactivity, lifecycle & side effect

> **Track:** Angular (TypeScript 6 · Signals/Zoneless) · **Bagian I:** Fondasi framework · **Estimasi:** ±5 jam · **Status:** Belum ditulis (Fase 2)

Halaman ini masih kerangka. Isi lengkapnya ditulis pada Fase 2 mengikuti [template modul](../../../_template/README-modul.md) dan [panduan penulisan](../../../PANDUAN-PENULISAN.md).

## Cakupan yang direncanakan

- Signals inti (signal, computed, linkedSignal, untracked) dan grafik reaktivitas halus
- effect() yang aman, cleanup onCleanup, serta DestroyRef + takeUntilDestroyed()
- Arsitektur Zoneless & OnPush (vs ChangeDetectionStrategy.Eager lama) tanpa Zone.js overhead
- Legacy Bridge: ngOnInit, ngOnChanges, ngOnDestroy, dan markForCheck() pada codebase Zone.js

---

← [02 · Komponen, komposisi & control flow](../02-komponen-komposisi-dan-control-flow/README.md) · [Bagian I](../README.md) · [Silabus](../../../SILABUS.md) · [04 · Dependency sharing & code reuse](../04-dependency-sharing-dan-code-reuse/README.md) →
