# Track Next.js (TypeScript 7 · App Router)

> **Profil industri:** Consumer e-commerce, media/editorial, SaaS publik SEO-critical & BFF · **Capstone:** [Consumer E-Commerce & Editorial (NusaMarket)](capstone-nusamarket/README.md) · **Estimasi:** ±197 jam (track + capstone), ±262 jam termasuk fondasi

Track ini mengajarkan arsitektur **Server-First** menggunakan **Next.js 16 App Router** di atas TypeScript 7 strict dari fondasi hingga level arsitek. Anda dapat langsung memulai track ini setelah menyelesaikan [00 · Fondasi bersama](../00-fondasi/README.md) tanpa harus menyelesaikan track `01-react` lebih dulu: seluruh primitif React (JSX, Hooks, Actions, `Suspense`) diajarkan langsung melalui lensa batas Server vs Client Component.

---

## Apa itu Next.js App Router

**Next.js** adalah full-stack React meta-framework. Jika React + Vite menghasilkan satu bundle JavaScript yang baru me-render UI setelah tiba di browser, Next.js App Router menjalankan komponen secara default di **server** (React Server Components) lalu mengirimkan HTML streaming beserta payload minimal, sambil menyisipkan komponen interaktif browser (`"use client"`) hanya di titik yang benar-benar membutuhkannya.

### Sejarah singkat

| Tahun | Peristiwa |
|---|---|
| 2016 | Next.js dirilis dengan **Pages Router** (`pages/`, `getServerSideProps` di era berikutnya): mempopulerkan SSR React tanpa konfigurasi Webpack manual. |
| 2022–2023 | **App Router** (`app/`) hadir membawa React Server Components, nested layouts, dan streaming `Suspense`. |
| 2024–2025 | Server Actions stabil sebagai mutasi terpadu, Partial Prerendering (PPR) mulai diperkenalkan. |
| 2025–2026 | **Next.js 16** (`16.5.1` di baseline ini) menyederhanakan caching menjadi eksplisit lewat **Cache Components** (`cacheComponents: true` & direktif `"use cache"`), serta mengganti konvensi `middleware.ts` menjadi **`proxy.ts`** agar batas jaringan dan eksekusi request lebih jelas. |

### Beda mental model dengan React SPA

Di `01-react`, setiap komponen dianggap berjalan di browser dan memanggil API lewat HTTP/CORS. Di `02-nextjs`, batas utamanya adalah **batas jaringan Server ↔ Browser**: Data Access Layer (`server-only`) dapat langsung berbicara ke database atau layanan internal tanpa membocorkan secret dan tanpa mengirim ukuran library server ke client bundle.

> [!NOTE]
> Track ini tetap menyertakan **Legacy Bridge Note** untuk membaca dan memigrasikan project perusahaan yang masih memakai **Pages Router** (`getServerSideProps`, `getStaticProps`, `_app.tsx`) maupun **`middleware.ts`** ke App Router modern (`proxy.ts`, Cache Components, Server Actions).

---

## Profil industri dan peran pekerjaan

Next.js menjadi pilihan utama di Indonesia dan global untuk:

- **Consumer e-commerce & marketplace (NusaMarket):** halaman katalog, pencarian, dan artikel ulasan menuntut SEO kuat, Time to First Byte (TTFB) cepat, Largest Contentful Paint (LCP) hijau, serta rich social preview (OpenGraph dinamis).
- **Portal media, editorial & landing page konversi tinggi:** mengandalkan SSG, ISR, dan CDN caching terkontrol per tag (`cacheTag` / `revalidateTag`).
- **SaaS web modern & Backend-for-Frontend (BFF):** memanfaatkan Route Handlers, Server Actions, dan Proxy untuk menyembunyikan token upstream di HttpOnly cookie tanpa mengirim secret API ke browser.

**Peran yang relevan:** Fullstack Frontend Engineer (Next.js/React), Web Performance & SEO Architect, Product Engineer di E-Commerce/Startup, dan BFF Developer TypeScript.

---

## Apa yang Anda kuasai di akhir track

1. Berpikir **Server-First**: memecah batas Server Component vs Client Component (`"use client"`) secara presisi tanpa membengkakkan Client JavaScript bundle.
2. Menguasai App Router Next.js 16: `layout.tsx`, `loading.tsx`, `error.tsx`, parallel/intercepting routes, async `params`/`searchParams`, dan **`proxy.ts`**.
3. Mengendalikan caching secara eksplisit dengan **Cache Components** (`"use cache"`, `cacheLife`, `cacheTag`, `updateTag`), Streaming `Suspense`, serta Partial Prerendering (PPR).
4. Membangun mutasi aman dengan Server Actions (`"use server"`), `useActionState`, validasi Zod di server, proteksi CSRF, dan Data Access Layer bertanda `server-only`.
5. Mengamankan sesi web menggunakan pola BFF Route Handlers + Keycloak OIDC, verifikasi ulang sesi di DAL, CSP cryptographic nonce di `proxy.ts`, serta masking data UU PDP.
6. Menguji seluruh lapisan dengan Vitest (DAL/Actions murni), Testing Library + MSW 3 (Client Components), dan Playwright melawan `next build && next start`.
7. Mengemas container Docker `output: "standalone"` non-root, mengatur i18n `next-intl`, Technical SEO, Next.js Multi-Zones untuk tim besar, PWA Serwist, serta streaming AI/MCP Route Handlers.

---

## Stack dan versi

| Aspek | Pilihan di track ini | Dokumentasi resmi |
|---|---|---|
| Runtime & Package Manager | Node.js 26 LTS · pnpm 10+ | [nodejs.org](https://nodejs.org/docs/latest/api/) · [pnpm.io](https://pnpm.io/) |
| Bahasa | TypeScript 7.0 (`strict: true`) | [typescriptlang.org](https://www.typescriptlang.org/docs/) |
| Meta-Framework | Next.js `16.5.1` (App Router) + React `19.3.1` | [nextjs.org/docs](https://nextjs.org/docs) · [react.dev](https://react.dev/) |
| Caching & Data | Cache Components (`"use cache"`), Data Access Layer, Route Handlers, TanStack Query (opsional client) | [nextjs.org/docs/app/getting-started/caching-and-revalidating](https://nextjs.org/docs/app/getting-started/caching-and-revalidating) |
| Validasi & Forms | React 19 Actions (`useActionState`) + Zod 4 | [zod.dev](https://zod.dev/) |
| Styling & Media | Tailwind CSS 4.3 · shadcn/ui · `next/image` · `next/font` | [tailwindcss.com](https://tailwindcss.com/docs) |
| Testing | Vitest 5 · Testing Library · MSW 3 · Playwright 1.66 | [vitest.dev](https://vitest.dev/) · [playwright.dev](https://playwright.dev/) |
| Skalabilitas & Ops | Turborepo · Next.js Multi-Zones · Docker `standalone` · OpenTelemetry (`instrumentation.ts`) | [nextjs.org/docs/app/guides/multi-zones](https://nextjs.org/docs/app/guides/multi-zones) |

---

## Peta track

| Bagian | Modul | Estimasi | Fase penulisan |
|---|---|---|---|
| [00 · Fondasi bersama](../00-fondasi/README.md) (lintas track) | 16 (F01–F16) | ±65 jam | Fase 1 |
| [Bagian I · Fondasi framework](bagian-1-fondasi-framework/README.md) | 7 (01–07) | ±30 jam | Fase 2 |
| [Bagian II · State, data & UI](bagian-2-state-data-dan-ui/README.md) | 5 (08–12) | ±24 jam | Fase 3 |
| [Bagian III · Production-ready](bagian-3-production-ready/README.md) | 5 (13–17) | ±24 jam | Fase 4 |
| [Bagian IV · Arsitektur skala besar](bagian-4-arsitektur-skala-besar/README.md) | 4 (18–21) | ±19 jam | Fase 5 |
| [Bagian V · DevOps & operasi](bagian-5-devops-dan-operasi/README.md) | 3 (22–24) | ±13 jam | Fase 6 |
| [Bagian VI · Integrasi & topik khusus](bagian-6-integrasi-dan-topik-khusus/README.md) | 6 (25–30) | ±27 jam | Fase 7 |
| [Capstone · Consumer E-Commerce & Editorial (NusaMarket)](capstone-nusamarket/README.md) | 5 milestone (M1–M5) | ±60 jam | Fase 2–7 |
| **Total** | 46 modul (16 fondasi + 30 track) + capstone | **±262 jam** (±197 jam tanpa fondasi) | |

### Peta belajar

```mermaid
flowchart LR
    F["00 · Fondasi bersama"] --> B1["Bagian I · Server-First & App Router"]
    B1 --> M1(["M1 · Katalog SSR & Cart Action"])
    M1 --> B2["Bagian II · Cache Components & Streaming"]
    B2 --> M2(["M2 · Checkout QRIS & SSE Order"])
    M2 --> B3["Bagian III · Proxy, BFF Auth & Playwright"]
    B3 --> M3(["M3 · Keycloak BFF & CSP Nonce"])
    M3 --> B4["Bagian IV · DAL, Turborepo & Multi-Zones"]
    B4 --> B5["Bagian V · Standalone Docker & CDN"]
    B5 --> M4(["M4 · Container Standalone & Serwist PWA"])
    M4 --> B6["Bagian VI · SEO, Full-stack DB & AI Tools"]
    B6 --> M5(["M5 · Asisten Belanja AI & SEO Audit"])
```

---

## Prasyarat dan tool

Pasang **Git**, **Node.js 26 LTS**, **pnpm 10+**, dan **VS Code** sesuai [SETUP.md](../SETUP.md). Fondasi serta Bagian I–II berjalan mandiri tanpa Docker; untuk PostgreSQL/Redis/Keycloak/OTel opsional mulai Bagian III dan VI, gunakan folder [infra/](../infra/README.md) (profile `nextjs`, `auth`, `observability`).

---

## Navigasi

- [Silabus lengkap](../SILABUS.md)
- [Beranda repository](../README.md)
- [00 · Fondasi bersama](../00-fondasi/README.md)
- Mulai track: [Bagian I · Fondasi framework](bagian-1-fondasi-framework/README.md)
