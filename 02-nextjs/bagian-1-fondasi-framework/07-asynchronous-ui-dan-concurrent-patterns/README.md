<!-- kerangka:stub -->
# Modul 07 · Asynchronous UI & concurrent patterns

> **Track:** Next.js (TypeScript 7 · App Router) · **Bagian I:** Fondasi framework · **Estimasi:** ±4 jam · **Status:** Belum ditulis (Fase 2)

Halaman ini masih kerangka. Isi lengkapnya ditulis pada Fase 2 mengikuti [template modul](../../../_template/README-modul.md) dan [panduan penulisan](../../../PANDUAN-PENULISAN.md).

## Cakupan yang direncanakan

- Streaming SSR bertahap dengan nested <Suspense> agar shell & bagian cepat langsung tampil
- Parallel data fetching (Promise.all) vs mencegah request waterfall berantai
- Pola modern meneruskan Promise dari Server Component ke Client Component lalu membaca via use()
- Legacy Bridge: blocking getServerSideProps yang menunggu semua query selesai sebelum kirim 1 byte HTML

---

← [06 · Forms & validasi kompleks](../06-forms-dan-validasi-kompleks/README.md) · [Bagian I](../README.md) · [Silabus](../../../SILABUS.md) · [08 · Client state & state machine](../../bagian-2-state-data-dan-ui/08-client-state-dan-state-machine/README.md) →
