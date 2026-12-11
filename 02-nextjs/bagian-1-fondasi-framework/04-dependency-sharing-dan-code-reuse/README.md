<!-- kerangka:stub -->
# Modul 04 · Dependency sharing & code reuse

> **Track:** Next.js (TypeScript 7 · App Router) · **Bagian I:** Fondasi framework · **Estimasi:** ±4 jam · **Status:** Belum ditulis (Fase 2)

Halaman ini masih kerangka. Isi lengkapnya ditulis pada Fase 2 mengikuti [template modul](../../../_template/README-modul.md) dan [panduan penulisan](../../../PANDUAN-PENULISAN.md).

## Cakupan yang direncanakan

- Mengisolasi modul dengan "server-only" dan "client-only" agar kredensial tidak bocor ke client bundle
- Deduplikasi request per HTTP request di Server Components dengan React cache()
- Menempatkan Context Providers hanya di Client boundary subtree tanpa memblokir SSR halaman
- Legacy Bridge: prop drilling di getServerSideProps lama vs Data Access Layer modern

---

← [03 · Reactivity, lifecycle & side effect](../03-reactivity-lifecycle-dan-side-effect/README.md) · [Bagian I](../README.md) · [Silabus](../../../SILABUS.md) · [05 · Routing & navigasi](../05-routing-dan-navigasi/README.md) →
