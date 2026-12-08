# ReactJS & Angular Engineering Handbook: Zero-to-Architect

[![Markdown Integrity CI](https://github.com/mumaralfajar/react-angular-handbook/actions/workflows/markdown-integrity.yml/badge.svg)](https://github.com/mumaralfajar/react-angular-handbook/actions/workflows/markdown-integrity.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
![React 19+](https://img.shields.io/badge/React-19%2B-61DAFB?logo=react&logoColor=black)
![Angular v19+](https://img.shields.io/badge/Angular-v19%2B-DD0031?logo=angular&logoColor=white)

> **Kurikulum dan Referensi Arsitektur Frontend Modern (React 19+ & Angular v19+)** — disusun secara *side-by-side* untuk membangun pemahaman mendalam dari mekanisme browser, fondasi bahasa, pola desain production, integrasi sistem enterprise, hingga pengambilan keputusan arsitektur (*Architecture Decision Records*).

---

## 1. Tujuan & Filosofi Handbook

Sebagian besar materi belajar frontend hanya mengajarkan sintaks API permukaan ("cara memakai `useState`" atau "cara membuat komponen Angular") tanpa menjelaskan **mengapa mekanisme internal bekerja seperti itu**, **kapan suatu pola menjadi anti-pattern di skala produksi**, dan **bagaimana memilih antara dua pendekatan yang sama-sama valid**.

Handbook ini dirancang dengan empat pilar utama:

1. **Zero-to-Architect**: Dimulai dari *Browser Rendering Pipeline*, *JavaScript Event Loop*, dan *TypeScript Type System* sebelum menyentuh framework, lalu naik bertahap hingga *SSR/Hydration*, *Security (BFF & PKCE)*, *Observability*, *Monorepo*, dan *Micro-Frontends*.
2. **Side-by-Side Comparison**: Mulai Bab 05 hingga Bab 18, setiap topik dibedah konsep universalnya terlebih dahulu, kemudian langsung dibandingkan implementasinya di **React 19+** dan **Angular v19+** secara berdampingan. Pendekatan ini memaksa kamu memahami *mental model* di balik sintaks.
3. **Modern-First + Legacy Bridge**: Contoh kode utama memakai standar modern (**React 19+**: Hooks, Actions, RSC, React Compiler; **Angular v19+**: Standalone Components by default, Signals, `@if`/`@for`, `inject()`, Zoneless). Namun setiap bab framework menyediakan bagian **Legacy Bridge** agar kamu tetap siap memelihara atau memigrasikan codebase enterprise lama (*Class Components, forwardRef, NgModules, `*ngIf`/`*ngFor`, Zone.js*).
4. **ADR-Oriented Thinking**: Setiap bab ditutup dengan **Matriks Keputusan Teknis & Trade-off (ADR-Style)** sehingga kamu terbiasa menimbang konsekuensi performa, *maintainability*, kompleksitas tim, dan *ecosystem risk*.

---

## 2. Peta Jalan Pembelajaran (Learning Roadmap)

```mermaid
flowchart TD
    B1["01. Fondasi Web, JS, TS & Tooling (Bab 01-04)"]
    B2["02. Core Framework Side-by-Side (Bab 05-10)"]
    B3["03. State, Data Layer, UI & SSR (Bab 11-14)"]
    B4["04. Security, Quality, Clean Arch & DevOps (Bab 15-18)"]
    B5["05. Studi Kasus Production & Selection Guide (Bab 19-21)"]
    B6["06. Hands-On Labs, Cheatsheet & Interview Bank (Bab 22-25)"]

    B1 --> B2
    B2 --> B3
    B3 --> B4
    B4 --> B5
    B5 --> B6
    B2 -. "Praktik Bertahap" .-> B6
```

---

## 3. Panduan Jalur Baca (Reading Paths)

Tidak semua pembaca perlu membaca seluruh buku secara linear dari Bab 01. Pilih jalur yang sesuai dengan posisi kamu saat ini:

| Jalur | Profil Pembaca | Urutan Bab yang Disarankan | Fokus Utama |
| :--- | :--- | :--- | :--- |
| **Jalur A: Pemula (Zero-to-Architect)** | Baru memulai frontend atau baru menguasai dasar HTML/CSS/JS ringan. | `01` → `02` → `03` → `04` → `05` → `06` → `07` → `08` → `09` → `10` → `11` → `12` → `13` → `14` → `15` → `16` → `17` → `18` → `19` → `20` → `21` → `22`–`25` | Membangun *mental model* browser dan JS/TS yang kokoh sebelum menguasai kedua framework secara seimbang. |
| **Jalur B: Mid-Level / Migrasi Framework** | Sudah produktif di salah satu framework (misal React) dan ingin menguasai framework lain (misal Angular) serta naik ke level senior. | `03` (TypeScript lanjut) → `05` s.d. `18` (Side-by-Side) → `19` → `20` → `21` → `24` (Cheatsheet) → `22`–`23` (Lab Tier 2–4) | Memetakan konsep yang sudah dikenal ke paradigma framework lain dan menutup celah arsitektur (*forms, RxJS, DI, testing, security*). |
| **Jalur C: Tech Lead / Software Architect** | Memimpin tim frontend, mengevaluasi teknologi, atau merancang arsitektur sistem enterprise. | `06` → `07` → `11` → `12` → `14` → `15` → `16` → `17` → `18` → `19` → `20` → `21` → `25` (Design Review) | Trade-off teknis, standar keamanan (BFF/PKCE), skalabilitas codebase (FSD/Nx/MFE), dan keputusan pemilihan React vs Angular. |

---

## 4. Konvensi Penulisan & Kode

- **Bahasa**: Narasi menggunakan Bahasa Indonesia semi-formal bergaya *engineering handbook*. Istilah teknis yang lazim dipakai di industri global dipertahankan dalam Bahasa Inggris (*state, props, hooks, signals, reconciliation, change detection, hydration, closure, dependency injection, backpressure, optimistic update, tree-shaking, barrel file*).
- **Standar Versi Kode**:
  - **React 19+**: Functional Components, Hooks, `ref` sebagai prop biasa (tanpa `forwardRef`), Form Actions (`useActionState`, `useFormStatus`, `useOptimistic`), React Compiler awareness, Vite (SPA) & Next.js App Router (Full-stack).
  - **Angular v19+**: Standalone Components secara *default* (properti `standalone: true` tidak perlu ditulis lagi di v19+, berbeda dengan v14–18), Signals (`signal`, `computed`, `effect`, `linkedSignal` *preview di v19*), Built-in Control Flow (`@if`, `@for ...; track ...`, `@switch`, `@let`, `@defer`), `inject()`, Functional Guards & Interceptors, Typed Reactive Forms, `resource()` / `httpResource()` (*experimental di v19/v19.2+*), serta arsitektur **Zoneless** (`provideExperimentalZonelessChangeDetection` di v19 → stabil di v20+).
- **Anatomi Setiap Bab**:
  - **Konsep Inti & Mental Model** disertai diagram visual (Mermaid).
  - **Implementasi React 19+ vs Angular v19+** (pada Bab 05–18).
  - **Anti-Pattern (Bad) vs Production Best Practice (Good)** dengan anotasi risiko nyata di produksi.
  - **Legacy Bridge Note** (pada Bab 05–18) untuk membaca dan memigrasikan codebase lama.
  - **Matriks Keputusan Teknis & Trade-off (ADR-Style)**.
  - **Cek Pemahaman & Mini-Challenge** yang terhubung ke modul latihan.

---

## 5. Daftar Isi Lengkap (25 Bab + Referensi)

### Bagian 01 — Fondasi Web, Bahasa & Tooling (`01-fondasi/`)
1. [Bab 01: Web Platform & Browser Internals](./01-fondasi/01-web-platform-dan-browser-internals.md) — *HTTP/2-3, CORS, SOP, Cookies vs Web Storage, Browser Rendering Pipeline (DOM/CSSOM/Reflow/Paint/Composite), Semantic HTML, Modern CSS, dan evolusi MPA/SPA/SSR/SSG/ISR.*
2. [Bab 02: JavaScript Modern Mendalam](./01-fondasi/02-javascript-modern-mendalam.md) — *Execution Context, Closures & Stale Closure, `this`, Prototype, Immutability & Referential Equality, Event Loop (Microtask vs Macrotask), Promises/`async-await`, `AbortController`, FP essentials, dan ES Modules.*
3. [Bab 03: TypeScript untuk Arsitektur Frontend](./01-fondasi/03-typescript-untuk-arsitektur-frontend.md) — *Strict `tsconfig`, Discriminated Unions, Type Narrowing & Guards, Generics, Utility/Mapped/Conditional/Template Literal Types, `satisfies`, Branded Types, Decorators, serta perbandingan typing idioms React vs Angular.*
4. [Bab 04: Tooling, Build System & Developer Experience](./01-fondasi/04-tooling-build-system-dan-dx.md) — *Package managers (`npm`/`pnpm`/`Bun`), Vite vs Angular Application Builder (`esbuild`) vs Webpack, Code Splitting, Tree-Shaking, HMR, ESLint/Biome, Prettier, Husky, Git workflows, dan filosofi CLI.*

### Bagian 02 — Core Framework Side-by-Side (`02-core-side-by-side/`)
5. [Bab 05: Arsitektur Komponen & Template](./02-core-side-by-side/05-arsitektur-komponen-dan-template.md) — *JSX vs HTML Templates, Props/Callbacks vs `input()`/`output()`/`model()`, Children/Render Props vs `<ng-content>` & `ngTemplateOutlet`, list rendering & `key` vs `@for` + `track`, `@if`/`@switch`/`@let`, dan `ViewEncapsulation`.*
6. [Bab 06: Reactivity, Rendering & Lifecycle](./02-core-side-by-side/06-reactivity-rendering-dan-lifecycle.md) — *React Fiber, Virtual DOM, Reconciliation, Hooks (`useState`, `useEffect`, `useLayoutEffect`, `useRef`, `useSyncExternalStore`), React Compiler vs Angular Signals (`signal`, `computed`, `effect`, `linkedSignal`), `OnPush`, Zoneless, dan `DestroyRef`.*
7. [Bab 07: Komposisi, Dependency Injection & Code Reuse](./02-core-side-by-side/07-komposisi-dependency-injection-dan-reuse.md) — *Custom Hooks, Context API, Compound & Headless Components vs Angular Hierarchical DI (`inject()`, `InjectionToken`, `providers`/`viewProviders`, resolution modifiers), Directives, `hostDirectives`, dan Pipes.*
8. [Bab 08: Routing & Navigasi Enterprise](./02-core-side-by-side/08-routing-dan-navigasi-enterprise.md) — *URL as Single Source of Truth; React Router v7 & TanStack Router vs Angular Router (`provideRouter`, `withComponentInputBinding`, Functional Guards `CanActivateFn`/`CanDeactivateFn`/`CanMatchFn`, Resolvers, Lazy Loading, View Transitions).*
9. [Bab 09: Forms & Validasi Kompleks](./02-core-side-by-side/09-forms-dan-validasi-kompleks.md) — *Multi-step wizard, dynamic field arrays, async & cross-field validation; React Controlled/Uncontrolled, React 19 Form Actions (`useActionState`, `useFormStatus`, `useOptimistic`), React Hook Form + Zod vs Angular Typed Reactive Forms & `ControlValueAccessor`.*
10. [Bab 10: Asynchronous Programming & RxJS vs Async/Await](./02-core-side-by-side/10-asynchronous-programming-dan-rxjs-vs-async.md) — *React `async/await`, `AbortController`, `useTransition`, `useDeferredValue`, `Suspense`, `use()` vs Angular RxJS (Observables, Subjects, `switchMap`/`mergeMap`/`concatMap`/`exhaustMap`, error handling, `takeUntilDestroyed`) dan RxJS ↔ Signals Interop.*

### Bagian 03 — State, Data Layer, UI & Rendering Lanjut (`03-state-data-dan-rendering/`)
11. [Bab 11: State Management & Arsitektur Data](./03-state-data-dan-rendering/11-state-management-dan-arsitektur-data.md) — *Taksonomi State, Finite State Machines; React (`useReducer`, Zustand, Redux Toolkit) vs Angular (Signal Services, NgRx SignalStore, NgRx Store + Effects), serta ADR pemilihan state architecture.*
12. [Bab 12: Integrasi API, Realtime & Backend](./03-state-data-dan-rendering/12-integrasi-api-realtime-dan-backend.md) — *OpenAPI codegen, Anti-Corruption Layer, RFC 9457 (penerus RFC 7807); TanStack Query vs Angular `HttpClient` + `HttpInterceptorFn` + `httpResource()` (exp. v19.2+); GraphQL, WebSocket, SSE, Backend-for-Frontend (BFF), serta integrasi NestJS/Go/Firebase/Supabase.*
13. [Bab 13: Styling, Design System & Accessibility](./03-state-data-dan-rendering/13-styling-design-system-dan-accessibility.md) — *Design Tokens, Tailwind CSS v4, Radix UI / shadcn/ui vs Angular CDK + Angular Material M3, membangun Internal Design System, Storybook, serta Accessibility (WCAG 2.2 AA, focus trap, `aria-live`).*
14. [Bab 14: SSR, Meta-Framework & Performa Web](./03-state-data-dan-rendering/14-ssr-meta-framework-dan-performa-web.md) — *CSR/SSR/SSG/ISR/Streaming/Incremental Hydration; Next.js App Router (RSC, Server Actions, Caching) vs Angular SSR (`@angular/ssr`, Hybrid Rendering, Event Replay, `@defer` Incremental Hydration, `TransferState`, AnalogJS); Core Web Vitals (LCP, INP, CLS), virtualization, Web Workers.*

### Bagian 04 — Keamanan, Kualitas & Skala Enterprise (`04-keamanan-kualitas-dan-enterprise/`)
15. [Bab 15: Authentication, Authorization & Frontend Security](./04-keamanan-kualitas-dan-enterprise/15-authentication-authorization-dan-frontend-security.md) — *OAuth 2.0 + OIDC (Authorization Code + PKCE), ADR Token Storage (`localStorage` vs In-Memory + `HttpOnly` Cookie vs BFF Session), silent refresh queue anti-race-condition, RBAC/ABAC, Keycloak/Auth0/Clerk, XSS/CSRF/CSP/Trusted Types.*
16. [Bab 16: Testing, Quality Engineering & Observability](./04-keamanan-kualitas-dan-enterprise/16-testing-quality-engineering-dan-observability.md) — *Testing Trophy; Vitest + React Testing Library vs Angular Testing Library / TestBed + `ComponentHarness`, MSW network mocking, Playwright E2E, Error Boundaries vs `ErrorHandler`, Sentry, OpenTelemetry (`traceparent`), dan RUM Web Vitals.*
17. [Bab 17: Arsitektur Folder, Design Patterns & Clean Frontend](./04-keamanan-kualitas-dan-enterprise/17-arsitektur-folder-design-patterns-dan-clean-frontend.md) — *Feature-Based Architecture, Feature-Sliced Design (FSD), Clean/Hexagonal Architecture di frontend (kapan tepat vs over-engineering), Facade/Adapter/Strategy/Command patterns, serta boundary enforcement otomatis (ESLint & Nx).*
18. [Bab 18: Enterprise Scale — Monorepo, Micro-Frontends & DevOps](./04-keamanan-kualitas-dan-enterprise/18-enterprise-scale-monorepo-microfrontends-dan-devops.md) — *Nx vs Turborepo, Micro-Frontends (Module Federation, Web Components, trade-off organisasi), Multi-stage Docker & runtime config, GitHub Actions CI/CD, i18n, Feature Flags, dan PWA/Offline-First.*

### Bagian 05 — Studi Kasus Arsitektur & Perbandingan Keputusan (`05-studi-kasus/`)
19. [Bab 19: Studi Kasus React — Consumer E-Commerce & Editorial Platform (NusaMarket)](./05-studi-kasus/19-case-study-react-consumer-ecommerce-platform.md) — *Blueprint arsitektur end-to-end React 19 + Next.js App Router + TanStack Query + Zustand + RHF/Zod + Tailwind/shadcn untuk domain SEO-critical dan trafik tinggi.*
20. [Bab 20: Studi Kasus Angular — Enterprise Banking & ERP Portal (FinCore)](./05-studi-kasus/20-case-study-angular-enterprise-banking-erp-portal.md) — *Blueprint arsitektur end-to-end Angular v19+ (Standalone, Signals, Zoneless) + Nx + NgRx SignalStore + RxJS + Typed Reactive Forms + Material/CDK + BFF OIDC untuk sistem regulasi ketat.*
21. [Bab 21: Perbandingan Keputusan Teknis & Framework Selection Guide](./05-studi-kasus/21-perbandingan-keputusan-teknis-dan-framework-selection-guide.md) — *Matriks perbandingan 20+ dimensi React vs Angular, analisis swap arsitektur lintas domain, Decision Tree & Scorecard pemilihan framework, serta playbook migrasi legacy & Strangler Fig coexistence.*

### Bagian 06 — Latihan, Solusi, Cheatsheet & Interview Bank (`06-referensi-dan-latihan/`)
22. [Bab 22: Hands-On Labs & Tantangan Arsitektur](./06-referensi-dan-latihan/22-hands-on-labs-dan-tantangan-arsitektur.md) — *10 tantangan terstruktur bertingkat (Tier 1 Pemula hingga Tier 4 System Design & ADR Challenge) lengkap dengan spesifikasi bisnis, edge cases, dan rubrik penilaian.*
23. [Bab 23: Panduan Solusi & Code Review Labs](./06-referensi-dan-latihan/23-panduan-solusi-dan-review-labs.md) — *Arsitektur referensi, cuplikan solusi kunci React 19 & Angular v19+, serta daftar kesalahan umum yang sering muncul pada review kode.*
24. [Bab 24: Cheatsheet Side-by-Side & Glossary Teknis](./06-referensi-dan-latihan/24-cheatsheet-side-by-side-dan-glossary.md) — *Tabel translasi cepat React 19 ↔ Angular v19+ untuk 35+ pola harian, serta Glossary 110+ istilah teknis frontend Inggris–Indonesia.*
25. [Bab 25: Bank Pertanyaan Interview & Design Review](./06-referensi-dan-latihan/25-bank-pertanyaan-interview-dan-design-review.md) — *30+ pertanyaan teknis bertingkat (Junior, Mid, Senior/Architect) dan 3 skenario Frontend System Design lengkap dengan ekspektasi jawaban mendalam dan red flags.*

---

Mulai perjalanan belajar kamu dari [Bab 01: Web Platform & Browser Internals](./01-fondasi/01-web-platform-dan-browser-internals.md) atau lompat langsung ke jalur yang sesuai dengan profilmu pada tabel di atas.
