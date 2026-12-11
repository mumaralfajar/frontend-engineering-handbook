<!-- kerangka:stub -->
# Modul 03 · Reactivity, lifecycle & side effect

> **Track:** Next.js (TypeScript 7 · App Router) · **Bagian I:** Fondasi framework · **Estimasi:** ±5 jam · **Status:** Belum ditulis (Fase 2)

Halaman ini masih kerangka. Isi lengkapnya ditulis pada Fase 2 mengikuti [template modul](../../../_template/README-modul.md) dan [panduan penulisan](../../../PANDUAN-PENULISAN.md).

## Cakupan yang direncanakan

- Menghindari useEffect untuk fetch awal dengan memindahkan pembacaan data ke Server Component dan state UI ke URL
- Isolasi interaktivitas browser di komponen daun "use client" agar bundle client kecil
- Lifecycle request server di Next.js: after() untuk tugas pasca-response tanpa memblokir TTFB
- Legacy Bridge: migrasi pola useEffect + fetch pada SPA lama menjadi Server-First component

---

← [02 · Komponen, komposisi & control flow](../02-komponen-komposisi-dan-control-flow/README.md) · [Bagian I](../README.md) · [Silabus](../../../SILABUS.md) · [04 · Dependency sharing & code reuse](../04-dependency-sharing-dan-code-reuse/README.md) →
