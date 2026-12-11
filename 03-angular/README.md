# Track Angular (TypeScript 6 · Signals/Zoneless)

> **Profil industri:** Perbankan, finansial, BUMN, portal enterprise berregulasi ketat · **Capstone:** [Enterprise Core Banking Portal (FinCore)](capstone-fincore-portal/README.md) · **Estimasi:** ±197 jam (track + capstone), ±262 jam termasuk fondasi

Track ini membimbing Anda menguasai **Angular 22** modern (Standalone Components default, Signals reaktif halus, Signal Forms, Zoneless change detection, `OnPush` default, dan `@angular/ssr`) untuk membangun portal enterprise berstandar perbankan yang tahan puluhan tahun pemeliharaan tim besar. Anda dapat langsung memulai track ini setelah [00 · Fondasi bersama](../00-fondasi/README.md).

---

## Apa itu Angular modern (v22)

**Angular** adalah platform aplikasi web "batteries-included" dari Google berbasis TypeScript dengan compiler AOT (Ahead-of-Time). Berbeda dari React yang hanya menyediakan layer UI lalu menyerahkan pilihan router, form, HTTP, dan DI ke komunitas, Angular menyatukan arsitektur resmi komponen, Dependency Injection hierarkis, Router, Reactive & Signal Forms, HttpClient, internationalization, dan CLI build budget dalam satu platform terpadu.

### Sejarah singkat

| Tahun | Peristiwa |
|---|---|
| 2016 | Angular 2 dirilis ulang memakai TypeScript, `NgModule`, RxJS, dan `Zone.js` untuk change detection otomatis. |
| 2022–2023 | Standalone Components dan `inject()` memperkenalkan cara penulisan tanpa boilerplate `NgModule`; Signals mulai hadir sebagai primitif reaktif baru (v16). |
| 2024 | Built-in control flow (`@if`, `@for ... track`), `@defer` lazy views, dan Zoneless preview membawa lonjakan DX & performa. |
| Nov 2024 | Angular v19 menjadikan Standalone Components aktif **secara default** dan memperkenalkan Incremental Hydration serta `linkedSignal`. |
| 2026 | **Angular v22** (`22.3.3` di baseline ini) mewajibkan **TypeScript 6.0**, menjadikan **`OnPush` & Zoneless sebagai default**, menstabilkan **Signal Forms** (`form()`, `[formField]`) serta `resource()`/`httpResource()`, mengganti default HTTP backend ke `FetchBackend`, dan menjadikan **Vitest** sebagai test runner bawaan CLI menggantikan Karma/Jasmine. |

### Catatan versi TypeScript untuk Angular 22

> [!NOTE]
> Berdasarkan `peerDependencies` resmi `@angular/compiler-cli@22.3.3`, compiler Angular 22 mensyaratkan **TypeScript `6.0.x`** (`>=6.0 <6.1`). Karena itu seluruh folder `kode/` dan `solusi/` di track `03-angular` mem-pin TypeScript `6.0.x` di `package.json`, sementara `00-fondasi`, `01-react`, dan `02-nextjs` sudah memakai TypeScript `7.0.x`. Pola strict TypeScript (`strict`, generics, discriminated union) yang Anda pelajari di Fondasi tetap 100% berlaku.

### Legacy Bridge Note

Di bank, BUMN, dan korporasi Indonesia masih banyak aplikasi aktif yang berjalan di Angular v14–v18 berbasis `NgModule`, `Zone.js`, `@Input`/`@Output` dekorator, `*ngIf`/`*ngFor`, serta test Karma/Jasmine. Karena itu setiap modul menyertakan catatan **Legacy Bridge** agar Anda mampu memelihara codebase lama maupun memigrasikannya bertahap ke Angular 22 tanpa big-bang rewrite.

---

## Profil industri dan peran pekerjaan

- **Perbankan, multifinance & BUMN:** konsistensi struktur antar-puluhan squad, Dependency Injection ketat untuk audit/logging/auth interceptor, form transaksi kompleks multi-validasi, serta kepatuhan keamanan (CSP & Trusted Types bawaan template compiler).
- **Portal back-office & ERP berskala tim besar:** dukungan jangka panjang LTS dan tooling enterprise seperti Nx Workspace (`nx affected`) serta batas bundle yang ditegakkan CLI.
- **Pasangan ideal core banking backend:** capstone **FinCore Portal** menjadi pasangan UI operasional untuk capstone Spring Boot (`Mini Core Banking`) di [backend-engineering-handbook](https://github.com/mumaralfajar/backend-engineering-handbook), sekaligus tetap runnable mandiri lewat mock/HTTP testing.

**Peran yang relevan:** Angular Frontend Engineer, Enterprise Portal Architect, Core Banking UI Developer, dan Fullstack Engineer (Java/Spring Boot + Angular atau .NET + Angular).

---

## Apa yang Anda kuasai di akhir track

1. Membangun komponen Angular 22 Standalone dengan Signal Inputs (`input()`, `output()`, `model()`), built-in control flow (`@if`, `@for ... track`, `@defer`), Signals (`signal`, `computed`, `linkedSignal`), dan Zoneless `OnPush`.
2. Merancang Dependency Injection hierarkis (`inject()`, `@Service()`, `InjectionToken`), Directive Composition (`hostDirectives`), serta Functional Router Guards (`CanActivateFn`, `CanMatchFn`) & Resolvers.
3. Menguasai **Signal Forms** stabil v22 dan **Typed Reactive Forms** (`FormArray`, cross-field/async validator, `ControlValueAccessor`), serta arsitektur **RxJS** yang benar (flattening operators anti-race-condition, `takeUntilDestroyed`, `bufferTime`/`auditTime` backpressure, dan interop `toSignal`).
4. Mengelola state skala fitur dan enterprise menggunakan Signal Services dan **NgRx SignalStore 22** (`@ngrx/signals`), serta data fetching lewat `HttpClient` (`FetchBackend`), `HttpInterceptorFn`, dan `httpResource()`.
5. Membangun UI aksesibel dengan Tailwind CSS 4.3, Angular Material 22 (M3), Angular CDK (`Overlay`, `Dialog`, `A11yModule`), serta pengujian menggunakan `ComponentHarness` dan Vitest 5.
6. Mengamankan portal perbankan dengan OIDC PKCE / BFF Keycloak, `DomSanitizer` + Trusted Types, masking NIK (UU PDP), maker-checker authorization, OpenTelemetry (`traceparent`), dan Playwright E2E + CLI budget.
7. Mengelola enterprise monorepo Nx (`@nx/enforce-module-boundaries`), Native Federation, `@angular/elements`, container Docker Nginx/`@angular/ssr` dengan runtime config (`provideAppInitializer`), `@angular/service-worker` PWA, dan migrasi codebase Angular klasik.

---

## Stack dan versi

| Aspek | Pilihan di track ini | Dokumentasi resmi |
|---|---|---|
| Runtime & Package Manager | Node.js 26 LTS · pnpm 10+ | [nodejs.org](https://nodejs.org/docs/latest/api/) · [pnpm.io](https://pnpm.io/) |
| Bahasa | TypeScript `6.0.x` (`>=6.0 <6.1`, `strict: true`, `strictTemplates: true`) | [typescriptlang.org](https://www.typescriptlang.org/docs/) |
| Framework & CLI | Angular `22.3.3` · Angular CLI `22.3.1` | [angular.dev](https://angular.dev/) |
| State Management | Signals · NgRx SignalStore `22.0.1` · RxJS 7 | [ngrx.io](https://ngrx.io/guide/signals) · [rxjs.dev](https://rxjs.dev/) |
| UI Library & Styling | Tailwind CSS 4.3 · Angular Material `22.3.3` (M3) · Angular CDK `22.3.3` | [material.angular.dev](https://material.angular.dev/) |
| Testing | Vitest 5 (default CLI v22) · Testing Library · CDK Harness · Playwright 1.66 | [angular.dev/guide/testing](https://angular.dev/guide/testing) |
| Monorepo & MFE | Nx Workspace · Native Federation · `@angular/elements` | [nx.dev](https://nx.dev/) · [angulararchitects.io](https://www.angulararchitects.io/) |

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
| [Capstone · Enterprise Core Banking Portal (FinCore)](capstone-fincore-portal/README.md) | 5 milestone (M1–M5) | ±60 jam | Fase 2–7 |
| **Total** | 46 modul (16 fondasi + 30 track) + capstone | **±262 jam** (±197 jam tanpa fondasi) | |

### Peta belajar

```mermaid
flowchart LR
    F["00 · Fondasi bersama"] --> B1["Bagian I · Standalone, Signals & RxJS"]
    B1 --> M1(["M1 · Portal CIF & Signal Forms"])
    M1 --> B2["Bagian II · SignalStore, HttpClient & CDK"]
    B2 --> M2(["M2 · Mutasi Live & Material M3"])
    M2 --> B3["Bagian III · OIDC, Trusted Types & Harness"]
    B3 --> M3(["M3 · Maker-Checker & Audit OTel"])
    M3 --> B4["Bagian IV · Nx Boundaries & Native Fed"]
    B4 --> B5["Bagian V · Docker Config & Budgets"]
    B5 --> M4(["M4 · AppInitializer & Offline Outbox"])
    M4 --> B6["Bagian VI · RxJS Finansial, Grid & AI"]
    B6 --> M5(["M5 · Data Grid, CS AI & Hardening"])
```

---

## Prasyarat dan tool

Pasang **Git**, **Node.js 26 LTS**, **pnpm 10+**, dan **VS Code** (+ extension Angular Language Service) sesuai [SETUP.md](../SETUP.md). Fondasi serta Bagian I–II berjalan mandiri tanpa Docker; untuk Keycloak OIDC & OpenTelemetry Grafana opsional mulai Bagian III, gunakan folder [infra/](../infra/README.md). Capstone [FinCore Portal](capstone-fincore-portal/README.md) dirancang sejalan dengan API Spring Boot (`Mini Core Banking`) di [backend-engineering-handbook](https://github.com/mumaralfajar/backend-engineering-handbook).

---

## Navigasi

- [Silabus lengkap](../SILABUS.md)
- [Beranda repository](../README.md)
- [00 · Fondasi bersama](../00-fondasi/README.md)
- Mulai track: [Bagian I · Fondasi framework](bagian-1-fondasi-framework/README.md)
