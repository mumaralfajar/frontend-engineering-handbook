# Rencana Kurikulum: Frontend Engineering dengan React, Next.js & Angular

> **Status:** Draft Fase 0 · Menunggu review sebelum Fase 1 (11 Desember 2026) · Rencana v1.0

---

## 1. Ringkasan keputusan

| Aspek | Keputusan |
|---|---|
| Tujuan | Belajar mandiri (dari nol hingga siap arsitek/production), dengan penekanan pada mental model web, konvensi tim, best practice production, dan ADR |
| Titik awal | Pemula total web development: **fondasi web, HTML/CSS modern, JavaScript, dan TypeScript** diajarkan sekali di `00-fondasi/` (disertai kode & latihan runnable) tanpa mengulang tiga kali |
| Struktur | Fondasi bersama (`00-fondasi`) → 3 track sejajar (`01-react`, `02-nextjs`, `03-angular`) dengan nomor modul 1-to-1 → modul perbandingan (`04-perbandingan`) + lampiran (`05-lampiran`) |
| Posisi Next.js | Track mandiri sejak Modul 01 (`02-nextjs`) yang mengajarkan primitif React langsung melalui lensa Server-First & App Router, sejajar dengan React SPA (`01-react`) dan Angular (`03-angular`) |
| Format | Markdown per modul + project kode runnable (`kode/`, `solusi/`, `uji.ps1`) di setiap modul, ditambah sistem generator kerangka & CI Integrity |
| Studi kasus | Berbeda per track sesuai kekuatan framework & selaras dengan `backend-engineering-handbook`: SaaS Booking Console (**AntreRapi** · React SPA), E-Commerce & Editorial (**NusaMarket** · Next.js), Portal Core Banking (**FinCore** · Angular) |
| Strategi API mock & infra | Ringan di awal: Fondasi serta Bagian I–II memakai MSW 3 / mock server Node lokal (100% tanpa Docker); `infra/` Docker Compose opsional disediakan mulai Bagian III (Keycloak, Postgres Next.js, Redis, Mailpit, OpenTelemetry/Grafana) dengan port terpisah dari backend handbook |
| Transisi repo v1 | Edisi 25-bab lama dilestarikan di Git tag `v1-react-angular-handbook`; repo lokal/remote beralih ke `frontend-engineering-handbook` (Public); handbook backend (`backend-engineering-handbook`) ikut dibuka Public dan ditautkan silang |
| Bahasa penulisan | Bahasa Indonesia baku-luwes (`Anda`/`kita`, tanpa `kamu`), istilah teknis industri tetap dalam bahasa Inggris |

---

## 2. Catatan atas pemetaan industri dan tiga track

Pemilihan tiga track mewakili tiga arsitektur frontend utama yang paling banyak dicari di industri saat ini, khususnya ekosistem Indonesia dan global:

### React 19 dengan Vite 8 (`01-react`): Startup SaaS, Dashboard Operasional, Aplikasi Web Interaktif
- React tetap menjadi ekosistem UI terbesar untuk produk interaktif kaya state (dashboard admin, workspace kolaboratif, kasir/reservasi web) yang tidak bertumpu pada SEO per halaman atau sengaja berjalan di balik login sebagai SPA murni.
- Track ini mendalami mental model rendering client-side (Fiber, Hooks, React 19 Actions, Compiler), routing eksplisit (React Router v8 / TanStack Router), server state caching dengan TanStack Query, client state dengan Zustand, hingga arsitektur Monorepo & Module Federation.
- Capstone **AntreRapi Console** menjadi pasangan UI langsung untuk capstone NestJS (`SaaS Booking Multi-tenant`) di [backend-engineering-handbook](https://github.com/mumaralfajar/backend-engineering-handbook), sambil tetap bisa dijalankan mandiri lewat MSW/mock API.

### Next.js 16 App Router (`02-nextjs`): Consumer E-Commerce, Media/Editorial, SaaS Publik & BFF Web
- Untuk storefront, portal konten, atau web publik yang menuntut indeksasi mesin pencari (SEO), First Load cepat (LCP rendah), serta pemisahan tegas antara kode server sensitif dan bundle JavaScript browser, Next.js App Router menjadi standar industri di ekosistem React.
- Berbeda dari `01-react`, track `02-nextjs` tidak mengulang SPA routing dari nol, melainkan langsung membangun pola berpikir **Server-First**: Server Components (`RSC`), Client boundary (`'use client'`), Cache Components (`'use cache'`, `cacheTag`), Server Actions, Route Handlers sebagai BFF, dan `proxy.ts` (pengganti `middleware.ts` di Next.js 16).
- Capstone **NusaMarket** mempertahankan domain consumer e-commerce & editorial dari edisi handbook v1, kini lengkap dengan kode runnable end-to-end (katalog SSR/ISR/PPR, artikel review, keranjang persisten, BFF, serta simulasi checkout QRIS).

### Angular 22 (`03-angular`): Perbankan, Finansial, BUMN, Portal Enterprise Berregulasi Ketat
- Di sektor perbankan, asuransi, BUMN, dan ERP korporasi besar, Angular dipilih karena sifatnya yang terstruktur dan terintegrasi ("batteries-included"): Dependency Injection hierarkis, typed forms yang ketat, router dengan functional guards, CLI & build budgets bawaan, serta stabilitas jangka panjang.
- Track ini mengajarkan Angular modern era v22 **sejak hari pertama** (Standalone Components default, Signals, Signal Forms stabil, `@if`/`@for`/`@defer`, `HttpClient` berbasis Fetch API, `OnPush` & Zoneless sebagai default, serta Vitest sebagai test runner default), sekaligus menyediakan **Legacy Bridge Note** untuk membaca codebase korporasi yang masih memakai `NgModule`, `Zone.js`, dan `*ngIf`/`*ngFor`.
- Capstone **FinCore Portal** menjadi pasangan UI operasional untuk capstone Spring Boot (`Mini Core Banking`) di [backend-engineering-handbook](https://github.com/mumaralfajar/backend-engineering-handbook), lengkap dengan alur maker-checker, audit trail, dan proteksi keamanan ketat.

---

## 3. Versi baseline (dicek 11 Desember 2026 via npm registry)

Materi memakai rilis **stabil terbaru** yang terverifikasi di npm registry dan rilis resmi per Desember 2026 (LTS untuk runtime Node.js). Catatan penting peer dependency dipecahkan secara eksplisit sejak awal.

| Aspek | `00-fondasi` | `01-react` | `02-nextjs` | `03-angular` |
|---|---|---|---|---|
| Runtime | **Node.js 26 LTS** | **Node.js 26 LTS** | **Node.js 26 LTS** | **Node.js 26 LTS** |
| Package manager | **pnpm 10+** | **pnpm 10+** | **pnpm 10+** | **pnpm 10+** |
| Bahasa | **TypeScript 7.0** (7.0.2) | **TypeScript 7.0** (7.0.2) | **TypeScript 7.0** (7.0.2) | **TypeScript 6.0** (`>=6.0 <6.1`, peer dependency `@angular/compiler-cli@22.3.3`) |
| Framework & Build | Vite 8 (8.4.2), HTML5, CSS3 | React **19.3.1** + Vite **8.4.2** | Next.js **16.5.1** (App Router) + React **19.3.1** | Angular **22.3.3** + Angular CLI **22.3.1** (Signals, `OnPush`, Zoneless) |
| Testing | Vitest 5.1 | Vitest 5.1, Testing Library, MSW 3.0, Playwright 1.66 | Vitest 5.1, Testing Library, MSW 3.0, Playwright 1.66 | Vitest 5.1 (default CLI v22), TestBed/Harness, Playwright 1.66 |
| Linter / Formatter | Biome 2.6 / ESLint 10 | Biome / ESLint + Prettier | ESLint (`eslint-config-next`) + Prettier | Angular ESLint + Prettier |
| IDE | VS Code | VS Code / WebStorm | VS Code / WebStorm | VS Code (+ Angular Language Service) / WebStorm |

> **Catatan teknis penting:** Pemeriksaan npm `peerDependencies` `@angular/compiler-cli@22.3.3` menunjukkan Angular 22 secara eksplisit mensyaratkan `"typescript": ">=6.0 <6.1"`. Karena itu proyek `03-angular` mem-pin TypeScript `6.0.x`, sementara `00-fondasi`, `01-react`, dan `02-nextjs` memakai TypeScript `7.0.x`.

---

## 4. Stack lengkap per track (disesuaikan dengan karakter ekosistem)

| Aspek | `01-react` · AntreRapi Console | `02-nextjs` · NusaMarket | `03-angular` · FinCore Portal |
|---|---|---|---|
| Rendering & Build | Client-Side SPA (Vite 8) | App Router: RSC, Streaming, Cache Components, PPR | Standalone Components, Zoneless, `@defer` + `@angular/ssr` (Hybrid Rendering & Event Replay) |
| Routing | React Router v8 (`react-router` & `react-router/dom`) + pembanding TanStack Router | File-based App Router (`page`, `layout`, `loading`, `error`, parallel & intercepting routes) | Angular Router (`provideRouter`, `withComponentInputBinding`, Functional Guards & Resolvers) |
| Client State | `useReducer`, Zustand 5 (`useShallow`), FSM | URL Search Params + Zustand 5 hanya di Client island aman hydration | Signal Service, NgRx SignalStore 22 (`@ngrx/signals`), pembanding NgRx Store |
| Server State & Data | TanStack Query 5, `fetch`, OpenAPI codegen, RFC 9457 | Server `fetch` + Data Access Layer (`server-only`), `'use cache'` + `cacheTag`, Route Handlers, TanStack Query di client | `HttpClient` (`FetchBackend` default v22), `HttpInterceptorFn`, `resource()` / `httpResource()`, RxJS 7 |
| Forms & Validasi | React 19 Actions (`useActionState`, `useFormStatus`), React Hook Form 7 + Zod 4 | Server Actions (`"use server"`), `useActionState`, Zod 4 di server & client | Angular Signal Forms (`form()`, `[formField]`) + Typed Reactive Forms & `ControlValueAccessor` (enterprise forms & CVA) |
| Styling & Design System | Tailwind CSS 4.3, Design Tokens, Radix UI / shadcn/ui | Tailwind CSS 4.3, `next/font`, `next/image`, shadcn/ui di Server/Client boundary | Tailwind CSS 4.3, Angular Material 22 (M3) + Angular CDK (`A11yModule`, `Overlay`, `Dialog`) |
| Real-time | `EventSource` SSE & Socket.IO / WebSocket client | Route Handler streaming (`ReadableStream`) & client socket terkelola | RxJS `webSocket` & SSE Observable dengan `bufferTime`/`auditTime` backpressure |
| Auth & Security | OAuth 2.0 + OIDC PKCE, BFF / In-Memory + HttpOnly cookie, silent refresh queue, CSP/DOMPurify | Auth di `proxy.ts` + DAL + Route Handler BFF (Keycloak), CSRF Server Action, CSP nonce | `angular-auth-oidc-client` / BFF Keycloak, Auth `HttpInterceptorFn`, `DomSanitizer`, Trusted Types bawaan |
| Testing | Vitest 5, Testing Library, MSW 3, Playwright 1.66, axe-core | Vitest 5, Testing Library, MSW 3, Playwright melawan `next start` | Vitest 5, Angular Testing Library, CDK `ComponentHarness`, `provideHttpClientTesting`, Playwright |
| Observability & Error | Error Boundaries, Sentry, OpenTelemetry Browser (`traceparent`), RUM Web Vitals | `error.tsx` / `global-error.tsx`, `instrumentation.ts` (OTel Node + Browser), Sentry | Global `ErrorHandler`, Correlation ID Interceptor, OpenTelemetry Web, Sentry |
| Monorepo & MFE | Turborepo + pnpm workspaces, Module Federation 2.0 | Turborepo + `transpilePackages`, Next.js Multi-Zones | Nx Workspace (`nx affected`, boundary rules), Native Federation & Angular Elements |
| Ops & Deploy | Multi-stage Docker + Nginx SPA (`env.js` runtime config), Workbox PWA, Vercel/Cloudflare/Container | Multi-stage Docker (`output: 'standalone'`), CDN cache headers, Serwist PWA, Docker/Cloud Run/Vercel | Multi-stage Docker (Nginx SPA & Node SSR), `provideAppInitializer` runtime config, `@angular/service-worker` |
| AI/LLM & Integrasi ID | Vercel AI SDK / `fetch` streaming, format IDR/WIB–WIT, WhatsApp/booking mock | Route Handler AI streaming + Server Tools, Technical SEO, checkout QRIS sandbox | Stream assistant CS berbasis Signal/RxJS, sanitasi output LLM, `LOCALE_ID: 'id-ID'`, SNAP/audit compliance |
| Legacy Bridge | Class Component, `forwardRef`, `react-router-dom`, Redux klasik, CRA/Webpack → Vite 8 | Pages Router (`getServerSideProps`/`getStaticProps`), `middleware.ts` → `proxy.ts` | `NgModule`, `@Input`/`@Output` dekorator, `*ngIf`/`*ngFor`, `Zone.js`, Karma/Jasmine → Vitest |

**Infrastruktur bersama opsional (`infra/`):** Mulai Bagian III (Modul 13+, saat membahas Keycloak OIDC/BFF, Next.js full-stack cache/DB, dan OpenTelemetry Grafana), disediakan `infra/docker-compose.yml` dengan compose project terpisah (`belajar-frontend`) dan port tergeser (`55433`, `16379`, `18180`, `11025`/`18025`, `13300`, `14317`/`14318`/`19090`) agar aman berjalan berdampingan dengan `backend-engineering-handbook/infra/`.

---

## 5. Struktur repository

```text
frontend-engineering-handbook/
├── README.md                     # gambaran handbook, peta jalur belajar, tautan ke backend handbook
├── RENCANA-KURIKULUM.md          # dokumen rencana kurikulum yang disetujui
├── PANDUAN-PENULISAN.md          # aturan bahasa, istilah, kode, diagram, dan checklist selesai
├── SILABUS.md                    # daftar lengkap 125 unit, estimasi jam, dan progres (otomatis)
├── SETUP.md                      # panduan instalasi & konfigurasi tools di Windows 11
├── _template/                    # template README modul dan README folder kode/solusi
├── scripts/                      # silabus-data.mjs, generate-kerangka.mjs, cek-lingkungan.ps1
├── infra/                        # docker-compose opsional (Keycloak, Postgres, Redis, Mailpit, OTel)
├── 00-fondasi/                   # 16 modul fondasi web, HTML/CSS modern, JS, TS & platform (F01–F16)
├── 01-react/                     # Track React 19 + Vite 8 (Bagian I–VI: 30 modul + capstone AntreRapi)
├── 02-nextjs/                    # Track Next.js 16 App Router (Bagian I–VI: 30 modul + capstone NusaMarket)
├── 03-angular/                   # Track Angular 22 (Bagian I–VI: 30 modul + capstone FinCore)
├── 04-perbandingan/              # 9 modul perbandingan & ADR lintas 3 track (P01–P09)
└── 05-lampiran/                  # glosarium istilah, cheat sheet CLI, troubleshooting, bank interview, referensi
```

Setiap modul runnable mengikuti struktur konsisten:

```text
NN-slug-modul/
├── README.md        # materi modul (10 bagian standar)
├── kode/            # project contoh runnable + kode/README.md + kode/uji.ps1
└── solusi/          # solusi latihan-1..latihan-N yang lulus test
```

---

## 6. Template setiap modul

```text
# Modul NN · Judul Modul
> Track · Bagian · Level · Estimasi · Prasyarat

## Tujuan pembelajaran
## Konsep                         ← penjelasan + diagram Mermaid + Legacy Bridge Note (modul framework)
## Praktik                        ← langkah demi langkah, kode lengkap di ./kode
## Konvensi & best practice production
## Kesalahan umum (anti-pattern)
## Di dunia nyata                 ← konteks industri track
## Latihan                        ← 3–6 latihan berjenjang; solusi di ./solusi
## Ringkasan
## Referensi resmi
## Checkpoint capstone            ← berlaku di semua modul track (Bagian I–VI)
```

---

## 7. Kurikulum lengkap

### 00 · Fondasi bersama (16 modul · ±65 jam · Fase 1)

| # | Modul | Jam | Isi utama |
|---|---|---|---|
| F01 | Cara kerja browser, HTTP & web platform | 4 | Request/response, HTTP/1.1–3, CORS, SOP, Cookies vs Web Storage, Critical Rendering Path (DOM, CSSOM, Layout, Paint, Composite) |
| F02 | HTML semantik & aksesibilitas dasar | 4 | Landmark (`main`, `nav`, `header`, `section`), form semantik & label, keyboard navigation, fokus, peran ARIA & alt text |
| F03 | CSS modern: Box Model, Flexbox & Grid | 5 | `box-sizing`, Margin/Padding, Stacking Context & `z-index`, Flexbox 1D, CSS Grid 2D, responsive layout tanpa hack |
| F04 | CSS arsitektur: Custom Properties, `@layer` & Container Query | 4 | Design token via CSS Variables, Cascade Layers (`@layer`), Container Queries (`@container`), `:has()`, transisi berbasis compositor |
| F05 | Terminal, Git & GitHub workflow | 3 | PowerShell & bash, PATH, commit/branch/rebase, PR, `.gitignore`/`.gitattributes` di Windows, Conventional Commits |
| F06 | JavaScript 1: variabel, fungsi, closure & scope | 4 | `const`/`let`, tipe nilai vs referensi, lexical scope, hoisting, closure & stale closure, `this`, arrow function, ES Modules |
| F07 | JavaScript 2: object, array, immutability & prototipe | 4 | Structural sharing & immutability, `map`/`filter`/`reduce`, `Map`/`Set`, referential equality vs deep equality, prototype chain |
| F08 | JavaScript 3: Event Loop, Promise, async/await & fetch | 5 | Call Stack, Web APIs, Microtask vs Macrotask Queue, Render Frame, `Promise.all`/`allSettled`, `fetch`, `AbortController`, race condition |
| F09 | DOM API, Event Delegation, Storage & Web Workers | 4 | DOM traversal & mutation, Event Bubbling/Capturing & Delegation, `ResizeObserver`/`IntersectionObserver`, `localStorage` vs `IndexedDB`, Web Worker |
| F10 | TypeScript 1: tipe dasar, union, narrowing & strict tsconfig | 4 | Flag `strict: true` & `noUncheckedIndexedAccess`, primitive/literal types, `unknown` vs `any`, type narrowing & guard, `satisfies`, `as const` |
| F11 | TypeScript 2: generics, utility/mapped types & discriminated union | 5 | Generic function/type, constraints (`extends`), Discriminated Union + `never` exhaustiveness, `Pick`/`Omit`/`Record`, Branded Types |
| F12 | Tooling modern: Node.js, pnpm, bundler, Vite & linter | 4 | Runtime Node 26, pnpm workspace & bebas phantom dependency, ESM vs CommonJS, Vite/Rolldown, code splitting, tree-shaking, Biome & ESLint |
| F13 | Dasar testing web: Vitest & DOM testing | 4 | Piramida/Testing Trophy frontend, Vitest, assertion & spy/mock, testing DOM & async UI, kenapa hindari detail implementasi |
| F14 | Kontrak API web: REST, RFC 9457, OpenAPI & CORS | 4 | Status code HTTP, pagination cursor vs offset, error standar Problem Details (RFC 9457), menghasilkan tipe TS dari OpenAPI, Anti-Corruption Layer |
| F15 | Keamanan web dasar: XSS, CSRF, CSP & autentikasi browser | 4 | Stored/Reflected/DOM XSS, SameSite/HttpOnly Cookie vs Bearer token, CSRF, Content Security Policy, OAuth 2.0 PKCE konseptual |
| F16 | Peta arsitektur rendering & performa | 3 | CSR, SSR, SSG, ISR, Streaming SSR, Hydration vs Incremental Hydration, Core Web Vitals (LCP, INP, CLS), memetakan fondasi ke tiga track |

### Bagian I · Fondasi framework (Modul 01–07 · ±30 jam · Fase 2)

| # | Modul | Jam | `01-react` (React 19.3 + Vite 8) | `02-nextjs` (Next.js 16.5 App Router) | `03-angular` (Angular 22 Signals) |
|---|---|---|---|---|---|
| 01 | Anatomi project & mental model rendering | 4 | Vite 8 + React 19 entry, JSX, Virtual DOM & Fiber reconciliation | Struktur `app/`, Server-First rendering model, RSC payload vs HTML | Standalone bootstrap (`provideZonelessChangeDetection` / default Zoneless v22), metadata `@Component`, template & Signals |
| 02 | Komponen, komposisi & control flow | 4 | Props, `ref` prop tanpa `forwardRef`, `children`, render props, `.map()` + `key` | Komposisi Server & Client Component (`children` slot tanpa memaksa parent jadi client), streaming shell | `input()`, `output()`, `model()`, `<ng-content>`, `@if`/`@for ... track`/`@switch`/`@let`, `ViewEncapsulation` |
| 03 | Reactivity, lifecycle & side effect | 5 | `useState`, kapan TIDAK memakai `useEffect`, `useLayoutEffect`, `useRef`, `useSyncExternalStore` | Memindahkan state ke URL/Server agar tidak perlu `useEffect`, batas `'use client'`, `after()` server task | `signal()`, `computed()`, `effect()`, `linkedSignal`, `OnPush` default v22, Zoneless & `DestroyRef` |
| 04 | Dependency sharing & code reuse | 4 | Custom Hooks, Context API (dan batas re-render), Compound & Headless Components | `server-only`, Data Access Layer, React `cache()` di Server vs Context hanya di Client tree | Hierarchical DI (`inject()`, `@Service()`, `InjectionToken`, `providers`), Directives, `hostDirectives`, Pipes |
| 05 | Routing & navigasi | 4 | React Router v8 (`react-router` + `react-router/dom`), nested route, loaders/actions, search params, TanStack Router pembanding | File-based App Router (`layout.tsx`, `loading.tsx`, `error.tsx`, `not-found.tsx`), dynamic/parallel/intercepting routes | `provideRouter`, `withComponentInputBinding`, Functional Guards (`CanActivateFn`, `CanMatchFn`), Resolvers, lazy loadComponent |
| 06 | Forms & validasi kompleks | 5 | Controlled/uncontrolled, React 19 Actions (`useActionState`, `useFormStatus`), React Hook Form + Zod 4, field array | Server Actions (`"use server"`) untuk mutasi form, validasi Zod server & client, `useActionState` progressive enhancement | Signal Forms (`form()`, `[formField]`) stabil v22 + Typed Reactive Forms, `FormArray`, async validator & `ControlValueAccessor` |
| 07 | Asynchronous UI & concurrent patterns | 4 | `Suspense`, `use()`, `useTransition`, `useDeferredValue`, `AbortController` | Nested `Suspense` streaming SSR, parallel fetch di Server Component, meneruskan `Promise` ke Client | RxJS (`Observable`, `Subject`, `switchMap`/`exhaustMap`/`concatMap`/`mergeMap`), `takeUntilDestroyed`, `toSignal`/`toObservable` |

### Bagian II · State, data & UI (Modul 08–12 · ±24 jam · Fase 3)

| # | Modul | Jam | `01-react` | `02-nextjs` | `03-angular` |
|---|---|---|---|---|---|
| 08 | Client state & state machine | 5 | `useReducer`, Zustand 5 + `useShallow`, Finite State Machine | URL state (`searchParams`) vs Server state, Zustand store per-request aman hydration di Client | Signal Services, `@ngrx/signals` SignalStore (`withState`, `withComputed`, `withMethods`), NgRx Store + Effects |
| 09 | Integrasi API, caching & anti-corruption layer | 5 | TanStack Query 5 (keys, invalidation, optimistic update), OpenAPI DTO mapper, RFC 9457, MSW 3 | Server `fetch`, Cache Components (`"use cache"`, `cacheTag`, `revalidateTag`, `updateTag`), Route Handlers, TanStack Query client | `HttpClient` (`FetchBackend`), `HttpInterceptorFn`, `resource()` / `httpResource()` stabil v22, retry/backoff, ACL mapper |
| 10 | Styling modern, design system & aksesibilitas | 4 | Tailwind CSS 4.3, Design Tokens, Radix UI / shadcn/ui, WCAG 2.2 AA & focus trap | Tailwind CSS 4.3 + shadcn/ui di Server/Client boundary, `next/font`, CSS modules & WCAG 2.2 AA | Tailwind CSS 4.3, Angular Material 22 (M3) + Angular CDK (`Overlay`, `Dialog`, `A11yModule`), `ComponentHarness` |
| 11 | Real-time UI: SSE, WebSocket & backpressure | 5 | `EventSource` SSE, WebSocket/Socket.IO client, throttling/batching state, `useOptimistic` | Route Handler streaming (`ReadableStream` SSE), koneksi real-time di Client island, sinkronisasi ulang server cache | RxJS `webSocket` & SSE stream, `bufferTime`/`auditTime` backpressure, Signal live dashboard FinCore |
| 12 | Performa rendering & pengalaman pengguna | 5 | React Profiler, manual memo vs React Compiler, list virtualization, Web Workers, LCP/INP/CLS | Streaming SSR, Partial Prerendering (PPR), `next/image`, pemangkasan Client JS bundle, LCP/INP/CLS | `@defer` viewport/interaction/idle, Zoneless profiling, CDK Virtual Scroll, Web Workers, `@angular/ssr` Hybrid Rendering & Incremental Hydration |

### Bagian III · Production-ready (Modul 13–17 · ±24 jam · Fase 4)

| # | Modul | Jam | `01-react` | `02-nextjs` | `03-angular` |
|---|---|---|---|---|---|
| 13 | Autentikasi & manajemen sesi browser | 5 | OAuth 2.0 + OIDC PKCE + Keycloak, BFF session vs In-Memory + HttpOnly cookie, silent refresh single-flight queue | Proteksi sesi di `proxy.ts` (optimistic redirect), verifikasi ulang di DAL & Server Actions, Route Handler BFF Keycloak | OIDC PKCE (`angular-auth-oidc-client` / BFF Keycloak), Auth `HttpInterceptorFn`, silent refresh queue, `CanMatchFn` |
| 14 | Otorisasi, XSS/CSRF hardening & UU PDP | 5 | RBAC/ABAC UI, DOMPurify, CSP & Trusted Types, masking NIK/telepon & audit log (UU PDP) | CSP nonce dinamis di `proxy.ts`, proteksi CSRF & origin check di Server Actions / Route Handlers, masking data | Policy/role guards, `DomSanitizer`, CSP & Trusted Types bawaan Angular, audit & masking data nasabah (UU PDP) |
| 15 | Testing piramida: unit, komponen & integrasi | 5 | Vitest 5, React Testing Library, MSW 3, user-event, testing hook & A11y | Unit & Component test di Vitest, testing Server Actions & DAL murni (mock DB/fetch), integration test dengan MSW 3 | Vitest 5 (default v22), Angular Testing Library, `TestBed` Zoneless, CDK `ComponentHarness`, `provideHttpClientTesting` |
| 16 | End-to-end testing, visual regression & CI gates | 5 | Playwright 1.66 (POM, auth storageState, visual snapshot), axe-core, `size-limit` budget | Playwright melawan build `next start`, mock backend/SQLite deterministik, verifikasi cache header & SSR HTML | Playwright melawan `ng build`/preview, `angular.json` bundle budgets, axe-core, coverage gate di CI |
| 17 | Error handling, observability & monitoring web | 4 | Error Boundaries, Sentry, OpenTelemetry Browser (`traceparent` ke backend), RUM Web Vitals | `error.tsx`, `global-error.tsx`, `notFound()`, `instrumentation.ts` (OTel Node + Browser), Sentry | Global `ErrorHandler`, HttpInterceptor `traceparent` + korelasi ID, OpenTelemetry Web, Sentry |

### Bagian IV · Arsitektur skala besar (Modul 18–21 · ±19 jam · Fase 5)

| # | Modul | Jam | Fokus di ketiga track |
|---|---|---|---|
| 18 | Arsitektur folder, Feature-Sliced Design & boundaries | 5 | FSD (`app/pages/widgets/features/entities/shared`) vs Colocation Next.js vs Domain/Feature/UI/Data-access library Angular + rule lint boundary |
| 19 | Design patterns & clean architecture di frontend | 4 | Facade pattern, Adapter/ACL, Strategy, Command, kapan arsitektur berlapis berlebihan vs tepat guna (DAL di Next.js, SignalStore di Angular) |
| 20 | Monorepo, shared design system & tooling | 5 | Turborepo + pnpm workspaces (React & Next.js) vs Nx workspace (`nx affected` di Angular), shared UI & design tokens, Storybook |
| 21 | Micro-frontends & migrasi legacy (Strangler Fig) | 5 | Module Federation 2.0 (React), Next.js Multi-Zones (`rewrites` + `assetPrefix`), Native Federation + Angular Elements, dan kapan **tidak** memakai MFE |

### Bagian V · DevOps & operasi (Modul 22–24 · ±13 jam · Fase 6)

| # | Modul | Jam | Fokus di ketiga track |
|---|---|---|---|
| 22 | Containerization, multi-stage Docker & runtime config | 4 | Nginx non-root + `env.js` runtime config (React SPA), `output: 'standalone'` Node non-root & runtime env (Next.js), Nginx/SSR Node + `provideAppInitializer` (Angular) |
| 23 | CI/CD, supply chain security & feature flags | 4 | GitHub Actions pipeline, Dependabot, `pnpm audit`, SBOM, lighthouse/budget gates, feature flags dengan OpenFeature |
| 24 | Hosting, CDN caching & PWA / offline-first | 5 | Strategi `Cache-Control` immutable assets vs HTML/ISR/PPR, edge/reverse proxy, Workbox / Serwist / `@angular/service-worker` + IndexedDB offline queue |

### Bagian VI · Integrasi & topik khusus (Modul 25–30 · ±27 jam · Fase 7)

**Lintas track (Modul 25–26):**
- **25 · Internationalization (i18n), format Indonesia & multi-timezone (4 jam):** `i18next`/`react-intl`, `next-intl` App Router `[locale]`, `@angular/localize` / Transloco, `Intl.NumberFormat` IDR & zona waktu WIB/WITA/WIT aman hydration.
- **26 · Integrasi AI/LLM di frontend (streaming, RAG UI & MCP) (5 jam):** streaming chat UI (`fetch` `ReadableStream`), optimistic UX & pembatalan stream, Server Tools / Generative UI aman auth, sanitasi XSS output Markdown LLM.

**Khusus per track (Modul 27–30):**

| # | `01-react` | `02-nextjs` | `03-angular` | Jam |
|---|---|---|---|---|
| 27 | React 19 Compiler & fine-grained optimization | Cache Components, PPR & edge vs Node runtime | RxJS & Reactive Architecture mendalam untuk finansial | 5 |
| 28 | Canvas, data visualization & rich interactive editor | Next.js sebagai BFF penuh dengan PostgreSQL & Drizzle/Prisma | Dynamic Forms, approval workflow UI & enterprise data grid | 5 |
| 29 | Migrasi codebase React legacy (CRA/Webpack → Vite 8 & React 19) | Technical SEO, OpenGraph dinamis, sitemap & `proxy.ts` lanjutan | Migrasi Angular klasik (`NgModules`/`Zone.js` → Standalone/Signals/Zoneless) | 4 |
| 30 | Headless UI architecture & publishing design system | Migrasi Pages Router → App Router & multi-zone scaling | Angular CLI schematics, custom builders & CDK overlay architecture | 4 |

### Capstone per track (5 Milestone · ±60 jam per track)

| Milestone | Setelah | Jam | `01-react` · AntreRapi Console | `02-nextjs` · NusaMarket | `03-angular` · FinCore Portal |
|---|---|---|---|---|---|
| M1 | Bagian I | 10 | Shell konsol, kalender staf & layanan, alur booking form & state routing (MSW mock) | Katalog publik SSR + detail produk/artikel, search filter via URL params & cart action (SQLite/mock) | Shell portal perbankan Zoneless, daftar CIF/rekening, form transaksi terketik (`Signal Forms`) |
| M2 | Bagian II | 12 | TanStack Query sync, kalender drag/filter & live antrean SSE, A11y audit | Cache Components + tag invalidation, streaming Suspense, `next/image`, checkout QRIS sandbox & order status | `SignalStore` + `HttpClient`, antrean mutasi real-time ber-backpressure, CDK Dialog & Material M3 |
| M3 | Bagian III | 14 | Login Keycloak PKCE, RBAC/ABAC per tenant, Vitest + MSW + Playwright suite + OTel trace | Auth BFF & `proxy.ts`, proteksi Server Action & CSRF, CSP nonce, Playwright melawan `next start` | BFF/OIDC perbankan, guard peran & maker-checker UI, masking NIK (UU PDP), Vitest + Harness + Playwright |
| M4 | Bagian IV–V | 12 | Refactor FSD/Turborepo + paket UI internal, Docker Nginx non-root + `env.js`, CI & offline queue | Monorepo `transpilePackages`, Docker `standalone` non-root, CDN caching & CI, Serwist offline shell | Nx boundaries, Native Federation opsional, Docker + runtime config, CI CLI budgets & Service Worker outbox |
| M5 | Bagian VI | 12 | Multi-bahasa ID/EN & zona waktu WIB/WIT, AI asisten jadwal booking, React Compiler audit | i18n `next-intl`, Technical SEO & OpenGraph, asisten belanja AI streaming, audit halaman akhir | Lokalisasi ID + audit trail kepatuhan, asisten CS berbasis SOP streaming, data grid & hardening akhir |

---

## 8. Modul perbandingan (`04-perbandingan`) & lampiran (`05-lampiran`) — Fase 8

**04 · Perbandingan (9 modul, ±33 jam):**
`P01` Filosofi, ekosistem & pasar kerja frontend Indonesia · `P02` Rosetta Stone kode yang sama di React, Next.js & Angular · `P03` Reactivity & rendering model (Fiber vs RSC vs Signals) · `P04` Routing, data fetching & caching · `P05` Forms, validasi & state management · `P06` Security, SSR & hydration · `P07` Testing, DX & build toolchain · `P08` Benchmark bundle size, Core Web Vitals & memory footprint · `P09` Scorecard & ADR: kapan memilih React SPA, Next.js, atau Angular.

**05 · Lampiran (7 dokumen):**
`glosarium.md` (diperbarui bertahap sejak Fase 0) · `cheat-sheet-cli.md` (`pnpm`, `vite`, `next`, `ng`, `vitest`, `playwright`, `docker`, `git`) · `troubleshooting-windows.md` · `soal-interview-react.md` · `soal-interview-nextjs.md` · `soal-interview-angular.md` · `referensi.md`.

---

## 9. Rencana pengerjaan bertahap

Total **125 unit materi**: 16 fondasi + 3 × 30 modul track + 3 capstone (dibangun bertahap dalam 5 milestone M1–M5) + 9 perbandingan + 7 lampiran.

| Fase | Isi | Unit ditulis |
|---|---|---|
| 0 | Transisi repo, `RENCANA-KURIKULUM`, `PANDUAN-PENULISAN`, `SETUP`, `_template/`, `scripts/`, `infra/` opsional, kerangka seluruh modul, 3 track README, 3 spesifikasi capstone, glosarium awal, CI | 3 track + 3 capstone + 1 lampiran |
| 1 | `00-fondasi` (F01–F16 dengan contoh & latihan runnable) | 16 modul |
| 2 | Bagian I × 3 track (+ Capstone M1) | 21 modul |
| 3 | Bagian II × 3 track (+ Capstone M2) | 15 modul |
| 4 | Bagian III × 3 track (+ Capstone M3) | 15 modul |
| 5 | Bagian IV × 3 track | 12 modul |
| 6 | Bagian V × 3 track (+ Capstone M4) | 9 modul |
| 7 | Bagian VI × 3 track (+ Capstone M5 final) | 18 modul |
| 8 | `04-perbandingan`, sisa `05-lampiran`, review konsistensi menyeluruh | 9 modul + 6 lampiran |

Setiap fase diakhiri review kritis menyeluruh sebelum lanjut ke fase berikutnya. Setelah Fase 0 disetujui, penulisan dimulai dari Fase 1 (`00-fondasi`).
