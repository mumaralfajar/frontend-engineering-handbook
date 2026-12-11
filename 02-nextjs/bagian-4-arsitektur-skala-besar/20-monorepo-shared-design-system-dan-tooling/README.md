<!-- kerangka:stub -->
# Modul 20 · Monorepo, shared design system & tooling

> **Track:** Next.js (TypeScript 7 · App Router) · **Bagian IV:** Arsitektur skala besar · **Estimasi:** ±5 jam · **Status:** Belum ditulis (Fase 5)

Halaman ini masih kerangka. Isi lengkapnya ditulis pada Fase 5 mengikuti [template modul](../../../_template/README-modul.md) dan [panduan penulisan](../../../PANDUAN-PENULISAN.md).

## Cakupan yang direncanakan

- Turborepo + Next.js: berbagi paket UI, validasi Zod, dan auth utilities lintas portal & storefront
- Konfigurasi transpilePackages, CSS Tailwind monorepo source scanning, dan shared eslint/tsconfig presets
- Menguji perubahan paket bersama terhadap seluruh aplikasi di PR memakai remote/local Turbo cache
- Legacy Bridge: build manual tarballs npm atau symlink rapuh sebelum workspaces

---

← [19 · Design patterns & clean architecture di frontend](../19-design-patterns-dan-clean-architecture-di-frontend/README.md) · [Bagian IV](../README.md) · [Silabus](../../../SILABUS.md) · [21 · Micro-frontends & migrasi legacy (Strangler Fig)](../21-micro-frontends-dan-migrasi-legacy-strangler-fig/README.md) →
