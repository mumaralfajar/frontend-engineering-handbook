<!-- kerangka:stub -->
# Modul 19 · Design patterns & clean architecture di frontend

> **Track:** Next.js (TypeScript 7 · App Router) · **Bagian IV:** Arsitektur skala besar · **Estimasi:** ±4 jam · **Status:** Belum ditulis (Fase 5)

Halaman ini masih kerangka. Isi lengkapnya ditulis pada Fase 5 mengikuti [template modul](../../../_template/README-modul.md) dan [panduan penulisan](../../../PANDUAN-PENULISAN.md).

## Cakupan yang direncanakan

- Data Access Layer (DAL) + DTO transformation aman agar data sensitif server tidak lolos ke komponen UI
- Facade Server Actions + optimistic UI adapter dan Strategy pattern untuk metode pembayaran QRIS/VA
- Memisahkan business logic murni (dapat dites di Vitest tanpa Next runtime) dari adapter App Router
- Legacy Bridge: logika bisnis yang tersebar langsung di dalam getServerSideProps atau API route handler

---

← [18 · Arsitektur folder, Feature-Sliced Design & boundaries](../18-arsitektur-folder-feature-sliced-design-dan-boundaries/README.md) · [Bagian IV](../README.md) · [Silabus](../../../SILABUS.md) · [20 · Monorepo, shared design system & tooling](../20-monorepo-shared-design-system-dan-tooling/README.md) →
