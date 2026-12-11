<!-- kerangka:stub -->
# Modul 09 · Integrasi API, caching & anti-corruption layer

> **Track:** Next.js (TypeScript 7 · App Router) · **Bagian II:** State, data & UI · **Estimasi:** ±5 jam · **Status:** Belum ditulis (Fase 3)

Halaman ini masih kerangka. Isi lengkapnya ditulis pada Fase 3 mengikuti [template modul](../../../_template/README-modul.md) dan [panduan penulisan](../../../PANDUAN-PENULISAN.md).

## Cakupan yang direncanakan

- Data Access Layer (DAL) di server, fetch caching & Cache Components ("use cache", cacheTag, revalidateTag, updateTag)
- Route Handlers (route.ts) sebagai BFF tipis untuk webhook/third-party REST & normalisasi RFC 9457
- Kapan memadukan TanStack Query di Client island (infinite scroll interaktif) dengan data awal dari Server
- Legacy Bridge: fetch cache implisit App Router v13–14 dan getStaticProps revalidate

---

← [08 · Client state & state machine](../08-client-state-dan-state-machine/README.md) · [Bagian II](../README.md) · [Silabus](../../../SILABUS.md) · [10 · Styling modern, design system & aksesibilitas](../10-styling-modern-design-system-dan-aksesibilitas/README.md) →
