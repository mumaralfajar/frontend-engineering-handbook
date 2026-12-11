<!-- kerangka:stub -->
# Modul 18 · Arsitektur folder, Feature-Sliced Design & boundaries

> **Track:** Next.js (TypeScript 7 · App Router) · **Bagian IV:** Arsitektur skala besar · **Estimasi:** ±5 jam · **Status:** Belum ditulis (Fase 5)

Halaman ini masih kerangka. Isi lengkapnya ditulis pada Fase 5 mengikuti [template modul](../../../_template/README-modul.md) dan [panduan penulisan](../../../PANDUAN-PENULISAN.md).

## Cakupan yang direncanakan

- Kolokasi file fitur di App Router: menjaga src/app/ tetap tipis sebagai routing shell
- Menyusun lapisan src/features/, src/entities/, dan src/server/dal/ lengkap dengan batas server-only
- Penegakan aturan import lintas fitur via ESLint boundaries agar Server/Client kode tetap rapi
- Legacy Bridge: memindahkan helper campuran server/client dari utils/ tunggal ke boundary yang benar

---

← [17 · Error handling, observability & monitoring web](../../bagian-3-production-ready/17-error-handling-observability-dan-monitoring-web/README.md) · [Bagian IV](../README.md) · [Silabus](../../../SILABUS.md) · [19 · Design patterns & clean architecture di frontend](../19-design-patterns-dan-clean-architecture-di-frontend/README.md) →
