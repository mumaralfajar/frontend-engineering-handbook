# Track React (TypeScript 7 · Vite 8)

> **Profil industri:** Startup SaaS, dashboard operasional, aplikasi web interaktif · **Capstone:** [SaaS Booking Console (AntreRapi)](capstone-saas-booking-console/README.md) · **Estimasi:** ±197 jam (track + capstone), ±262 jam termasuk fondasi

Track ini membawa Anda dari dasar React 19 + Vite 8 sampai mampu merancang, mengamankan, menguji, dan mengoperasikan aplikasi frontend SaaS berskala tim yang siap production. Anda tidak perlu membaca track Next.js atau Angular lebih dulu — cukup pahami HTML, CSS, JavaScript, dan TypeScript dari [00 · Fondasi bersama](../00-fondasi/README.md).

---

## Apa itu React SPA (dengan Vite 8)

**React** adalah library UI deklaratif berbasis komponen yang memodelkan tampilan sebagai fungsi dari state. Alih-alih memerintahkan DOM secara imperatif langkah demi langkah, Anda mendeskripsikan struktur UI dalam JSX, lalu React Fiber menghitung pembaruan DOM minimal saat state berubah.

Karena React berfokus pada layer UI, aplikasi Single-Page Application (SPA) modern memadukannya dengan **Vite 8** sebagai dev server super cepat dan bundler production, lalu memilih library terbaik untuk routing, server state, client state, dan validasi form.

### Sejarah singkat

| Tahun | Peristiwa |
|---|---|
| 2013 | React dirilis open source oleh Meta: mempopulerkan komponen deklaratif dan JSX. |
| 2019 | React Hooks hadir (16.8), menggeser Class Component dan lifecycle method klasik. |
| 2022–2024 | React 18 membawa Concurrent Rendering (`Suspense`, `useTransition`) & Automatic Batching. |
| 2024–2026 | **React 19** (`19.3.1` di baseline ini) menstabilkan Actions (`useActionState`, `useFormStatus`, `useOptimistic`), `use()`, `ref` sebagai prop biasa tanpa `forwardRef`, serta **React Compiler** untuk auto-memoization saat build. |
| 2026 | **Vite 8** dan **React Router v8** (ESM-only, `react-router/dom`, middleware bawaan) menjadi standar modern SPA. |

### Posisi di ekosistem

Track ini berfokus pada arsitektur **SPA (Client-Side Rendering)** dengan Vite 8, tempat seluruh interaksi kaya state berjalan instan di browser di balik autentikasi. Bila aplikasi Anda membutuhkan indeksasi SEO publik per URL atau rendering server-first, bandingkan dengan track [Next.js (App Router)](../02-nextjs/README.md).

> [!NOTE]
> Memilih React + Vite bukan berarti mengabaikan codebase lama. Setiap modul menyertakan bagian **Legacy Bridge Note** agar Anda juga dapat membaca dan memigrasikan codebase perusahaan yang masih memakai Class Component, `forwardRef`, `react-router-dom` v6, Redux klasik, atau Create React App.

---

## Profil industri dan peran pekerjaan

React SPA sangat dominan di **perusahaan SaaS B2B/B2C, startup teknologi, dashboard operasional internal, agensi digital, dan software house**:

- **Dashboard operasional & SaaS di balik login:** tidak menuntut SEO per halaman, tetapi menuntut responsivitas instan, filter URL kompleks, kalender/drag-and-drop interaktif, dan sinkronisasi data real-time.
- **Tim produk dengan ekosistem fleksibel:** tim bebas menyusun stack terbaik (TanStack Query, Zustand, React Hook Form + Zod, Tailwind CSS + Radix/shadcn/ui) sesuai kompleksitas produk.
- **Pasangan BFF / API microservice:** cocok dipasangkan dengan backend seperti NestJS (`SaaS Booking Multi-tenant`), Spring Boot, atau ASP.NET Core.

**Peran yang relevan:** Frontend Engineer (React/TypeScript), Product Engineer di SaaS, Design System Engineer, dan Fullstack Engineer TypeScript.

---

## Apa yang Anda kuasai di akhir track

1. Membangun komponen React 19 yang idiomatik (Hooks modern, `ref` prop langsung, React 19 Actions, tanpa anti-pattern `useEffect` untuk derived state) di atas Vite 8 + TypeScript 7 strict.
2. Mengelola navigasi dan state URL dengan React Router v8 (serta membandingkannya dengan TanStack Router), dan validasi form bertingkat dengan React Hook Form + Zod 4.
3. Memisahkan client state (`useReducer`, Zustand 5 + FSM) dan server state (TanStack Query 5, RFC 9457, Anti-Corruption Layer).
4. Merancang UI aksesibel (WCAG 2.2 AA) memakai Tailwind CSS 4.3, Radix UI / shadcn/ui, real-time SSE/WebSocket, virtualization, dan Web Workers.
5. Mengamankan SPA dengan OAuth 2.0 OIDC PKCE / BFF Keycloak, silent refresh single-flight queue, proteksi XSS/CSP/Trusted Types, dan kepatuhan UU PDP.
6. Menulis test suite lengkap menggunakan Vitest 5, React Testing Library, MSW 3, Playwright 1.66, serta observability OpenTelemetry Browser & Sentry.
7. Mengorganisasikan codebase skala besar dengan Feature-Sliced Design (FSD), Turborepo + pnpm workspaces, Module Federation 2.0, Docker Nginx runtime config, CI/CD, PWA offline queue, i18n, dan streaming AI UI.

---

## Stack dan versi

| Aspek | Pilihan di track ini | Dokumentasi resmi |
|---|---|---|
| Runtime & Package Manager | Node.js 26 LTS · pnpm 10+ | [nodejs.org](https://nodejs.org/docs/latest/api/) · [pnpm.io](https://pnpm.io/) |
| Bahasa & Build Tool | TypeScript 7.0 (`strict: true`) · Vite 8 (`8.4.2`) | [typescriptlang.org](https://www.typescriptlang.org/docs/) · [vite.dev](https://vite.dev/) |
| UI Library | React `19.3.1` | [react.dev](https://react.dev/) |
| Routing | React Router v8 (`react-router` / `react-router/dom`) · TanStack Router | [reactrouter.com](https://reactrouter.com/) · [tanstack.com/router](https://tanstack.com/router) |
| Server & Client State | TanStack Query 5 · Zustand 5 | [tanstack.com/query](https://tanstack.com/query) · [zustand.docs.pmnd.rs](https://zustand.docs.pmnd.rs/) |
| Forms & Validation | React Hook Form 7 · Zod 4 · React 19 Form Actions | [react-hook-form.com](https://react-hook-form.com/) · [zod.dev](https://zod.dev/) |
| Styling & A11y | Tailwind CSS 4.3 · Radix UI / shadcn/ui | [tailwindcss.com](https://tailwindcss.com/docs) · [radix-ui.com](https://www.radix-ui.com/) |
| Testing | Vitest 5 · Testing Library · MSW 3 · Playwright 1.66 | [vitest.dev](https://vitest.dev/) · [mswjs.io](https://mswjs.io/) · [playwright.dev](https://playwright.dev/) |
| Monorepo & MFE | Turborepo · Module Federation 2.0 · Storybook | [turborepo.com](https://turborepo.com/docs) · [module-federation.io](https://module-federation.io/) |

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
| [Capstone · SaaS Booking Console (AntreRapi)](capstone-saas-booking-console/README.md) | 5 milestone (M1–M5) | ±60 jam | Fase 2–7 |
| **Total** | 46 modul (16 fondasi + 30 track) + capstone | **±262 jam** (±197 jam tanpa fondasi) | |

### Peta belajar

```mermaid
flowchart LR
    F["00 · Fondasi bersama"] --> B1["Bagian I · Fondasi React"]
    B1 --> M1(["M1 · Shell & Form Booking"])
    M1 --> B2["Bagian II · State, Query & Real-time"]
    B2 --> M2(["M2 · Kalender & SSE Live"])
    M2 --> B3["Bagian III · Auth, Test & OTel"]
    B3 --> M3(["M3 · PKCE, Playwright & Security"])
    M3 --> B4["Bagian IV · FSD & Monorepo"]
    B4 --> B5["Bagian V · Docker, CI & PWA"]
    B5 --> M4(["M4 · Nginx Config & Offline Queue"])
    M4 --> B6["Bagian VI · i18n, AI & Compiler"]
    B6 --> M5(["M5 · Asisten AI & Hardening"])
```

---

## Prasyarat dan tool

Pasang **Git**, **Node.js 26 LTS**, **pnpm 10+**, dan **VS Code** sesuai [SETUP.md](../SETUP.md). Seluruh `00-fondasi` serta Bagian I–II berjalan 100% lokal tanpa Docker memakai MSW 3; folder opsional [infra/](../infra/README.md) baru dipakai mulai Bagian III (Keycloak, Observability). Capstone [AntreRapi Console](capstone-saas-booking-console/README.md) juga dapat dihubungkan ke backend NestJS di [backend-engineering-handbook](https://github.com/mumaralfajar/backend-engineering-handbook) bila Anda ingin menguji integrasi end-to-end penuh.

---

## Navigasi

- [Silabus lengkap](../SILABUS.md)
- [Beranda repository](../README.md)
- [00 · Fondasi bersama](../00-fondasi/README.md)
- Mulai track: [Bagian I · Fondasi framework](bagian-1-fondasi-framework/README.md)
