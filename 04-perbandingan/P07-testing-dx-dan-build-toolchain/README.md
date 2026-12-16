# P07 · Testing, DX & Build Toolchain

**Bagian:** 04 · Perbandingan Lintas Framework  
**Level:** Menengah–Lanjut  
**Estimasi:** ±3 jam  
**Prasyarat:** Memahami setup build dan testing pada minimal dua track framework.

> **Ringkasan singkat:** Membandingkan toolchain build dan pengujian di ketiga ekosistem: [Vite](../../05-lampiran/glosarium.md#vite) 8 (Rolldown & Oxc) di React 19, Turbopack di Next.js 16, dan `@angular/build:application` berbasis [esbuild](../../05-lampiran/glosarium.md#esbuild) di Angular 22, mencakup kecepatan HMR, dukungan TypeScript ketat (TS 7 vs TS 6), piramida pengujian [Vitest](../../05-lampiran/glosarium.md#vitest) 5 + [MSW](../../05-lampiran/glosarium.md#msw) + Playwright, serta monorepo Turborepo vs Nx.

---

## Tujuan pembelajaran

Setelah mempelajari modul ini, Anda mampu:

1. Membandingkan arsitektur dev server, HMR, dan bundler production di antara Vite 8, Turbopack Next.js, dan Angular CLI esbuild Application Builder.
2. Menyusun piramida pengujian seragam memakai [Vitest](../../05-lampiran/glosarium.md#vitest) 5, Testing Library / `ComponentHarness`, [MSW](../../05-lampiran/glosarium.md#msw) / `HttpTestingController`, serta Playwright E2E.
3. Memilih antara Turborepo dan Nx untuk mengelola monorepo multi-squad.

---

## Analisis & perbandingan

```mermaid
flowchart LR
    A["Toolchain & Testing"] --> B["React 19: Vite 8 (Rolldown/Oxc) + Vitest + MSW"]
    A --> C["Next.js 16: Turbopack + Vitest + Playwright (next start)"]
    A --> D["Angular 22: Application Builder (esbuild) + Vitest + Harness"]
```

| Dimensi DX & Toolchain | React 19 + Vite 8 | Next.js 16 App Router | Angular 22 (Signals / Zoneless) |
|---|---|---|---|
| **Bundler & Dev Server** | [Vite](../../05-lampiran/glosarium.md#vite) 8 (Rolldown/Oxc). | Turbopack (default dev & build Next.js 16). | `@angular/build:application` ([esbuild](../../05-lampiran/glosarium.md#esbuild) + Vite). |
| **Versi TypeScript** | TypeScript 7 (Native Go `tsc`, sangat cepat). | TypeScript 7 + plugin checker Next.js. | TypeScript 6.0 + `strictTemplates` compiler. |
| **Unit & Component Test** | [Vitest](../../05-lampiran/glosarium.md#vitest) 5 + React Testing Library + [MSW](../../05-lampiran/glosarium.md#msw) 3. | Vitest 5 (Client & unit) + Playwright (RSC/Server Action). | Vitest 5 (default CLI Angular 22) + `ComponentHarness` + `HttpTestingController`. |
| **Monorepo populer** | Turborepo / pnpm workspaces. | Turborepo (`transpilePackages`). | Nx (`@nx/enforce-module-boundaries`, affected graph) atau pnpm. |

> [!IMPORTANT]
> **Di production:** Di Next.js 16, jangan mengandalkan unit test jsdom untuk menguji alur penuh Server Component + `proxy.ts` + Server Action; wajib jalankan Playwright E2E melawan hasil build `next start` di CI.

> [!WARNING]
> **Jebakan:** Menggunakan `tsconfig` yang mengizinkan `any` implisit atau mematikan `strictTemplates` di Angular menunda deteksi bug kontrak API hingga ke browser pengguna.

---

## Di dunia nyata

Ketiga capstone handbook ini membuktikan konvergensi toolchain modern:
- **Vitest 5 & Playwright 1.66:** Seluruh tiga track memakai Vitest untuk unit/integrasi cepat serta Playwright untuk verifikasi browser nyata di GitHub Actions.
- **Monorepo batas tegas:** **NusaMarket** memakai Turborepo (`@nusamarket/contracts`, `@nusamarket/ui`), **AntreRapi** memakai paket FSD + `@antrerapi/ui`, dan **FinCore Portal** menerapkan batas layer `feature -> data-access/ui/util` dengan skrip `lint:boundaries`.

---

## Latihan refleksi

1. Mengapa Angular 22 menjadikan Vitest sebagai runner default menggantikan Karma/Jasmine?
2. Kapan Nx lebih unggul dibanding Turborepo pada tim frontend beranggotakan 30+ engineer?
3. Apa perbedaan peran [MSW](../../05-lampiran/glosarium.md#msw) di React/Next.js dibanding `HttpTestingController` di Angular?

---

## Bacaan lanjutan

- [Vite Docs: Rolldown & Vite 8](https://vite.dev/guide/)
- [Vitest Docs: Guide](https://vitest.dev/guide/)
- [Angular Docs: Testing](https://angular.dev/guide/testing)

---

**Navigasi:** [← P06 · Security, SSR & Hydration Model](../P06-security-ssr-dan-hydration/README.md) · [Perbandingan](../README.md) · [Silabus](../../SILABUS.md) · [P08 · Benchmark Bundle Size, CWV & Footprint →](../P08-benchmark-bundle-size-cwv-dan-footprint/README.md)
