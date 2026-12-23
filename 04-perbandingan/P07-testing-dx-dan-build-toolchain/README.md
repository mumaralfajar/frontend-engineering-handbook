# P07 · Testing, DX & Build Toolchain

> **Bagian:** 04 · Perbandingan · **Level:** Lanjut · **Estimasi:** ±3 jam
> **Prasyarat:** Memahami setup build dan testing pada minimal dua track framework.

Memilih framework frontend tidak berhenti pada sintaks komponen; pilihan itu turut mengikat tim pada arsitektur bundler, latensi umpan balik lokal, disiplin type checking, batas eksekusi pengujian, dan orkestrasi monorepo. Modul ini membandingkan secara objektif React 19.3 dengan [Vite](../../05-lampiran/glosarium.md#vite) 8, Next.js 16.5 (App Router) dengan Turbopack, serta Angular 22 dengan `@angular/build:application`—mencakup keunggulan nyata maupun trade-off yang sering tersembunyi di balik benchmark.

---

## Tujuan pembelajaran

Setelah mempelajari modul ini, Anda mampu:

1. Membandingkan dev server, mekanisme [HMR](../../05-lampiran/glosarium.md#hmr), dan bundler production di Vite 8 (Rolldown dan Oxc), Turbopack, serta `@angular/build:application` berbasis [esbuild](../../05-lampiran/glosarium.md#esbuild).
2. Mengevaluasi dampak perbedaan TypeScript 7.0 native versus TypeScript 6.0 dengan `strictTemplates` terhadap keamanan kontrak dan kecepatan CI.
3. Merancang piramida pengujian dan [testing trophy](../../05-lampiran/glosarium.md#testing-trophy) memakai [Vitest](../../05-lampiran/glosarium.md#vitest) 5, Testing Library atau [ComponentHarness](../../05-lampiran/glosarium.md#component-harness), [MSW](../../05-lampiran/glosarium.md#msw) 3 atau `HttpTestingController`, serta [Playwright](../../05-lampiran/glosarium.md#playwright).
4. Memilih Turborepo atau Nx untuk [monorepo](../../05-lampiran/glosarium.md#monorepo) multi-squad beserta penegakan module boundary.
5. Menjelaskan keputusan toolchain melalui [ADR](../../05-lampiran/glosarium.md#adr) yang jujur soal kecepatan DX, reliabilitas tes, dan biaya pemeliharaan.

---

## Konsep

### Masalah yang diselesaikan

Pada repositori kecil dengan beberapa rute, hampir semua bundler terasa cepat dan setup tes apa pun tampak cukup. Gesekan sebenarnya muncul ketika aplikasi tumbuh menjadi puluhan fitur yang dikerjakan banyak squad dan di-deploy setiap hari.

Tiga masalah struktural menjadi penentu utama. Pertama, **latensi umpan balik**: HMR yang lambat memutus fokus kerja, sementara CI dua puluh menit memaksa tim menumpuk perubahan besar dalam satu pull request berisiko tinggi. Kedua, **kesenjangan paritas** antara pengujian dan runtime production: kode yang lolos transpiler cepat belum tentu lolos type checker, dan komponen hijau di `jsdom` atau [happy-dom](../../05-lampiran/glosarium.md#happy-dom) belum tentu bekerja di Server Component, `proxy.ts`, atau mode zoneless browser nyata. Ketiga, **tata kelola skala**: tanpa batas dependensi antar-paket, [tree-shaking](../../05-lampiran/glosarium.md#tree-shaking) rusak oleh [barrel file](../../05-lampiran/glosarium.md#barrel-file) berlapis dan perubahan kecil memicu rebuild seluruh repo.

### Arsitektur dev server, HMR, dan bundler production

Ketiga ekosistem modern bergerak menuju engine native berbasis Rust atau Go guna menghilangkan perbedaan perilaku antara dev server dan bundler production, namun pusat desainnya berbeda.

**React 19.3 + Vite 8 (Rolldown dan Oxc).** Generasi Vite sebelumnya memakai esbuild saat development dan Rollup saat production, sehingga sesekali memicu bug ketidakcocokan plugin antar-tahap. Vite 8 menyatukannya melalui [Rolldown](../../05-lampiran/glosarium.md#rolldown) (bundler Rust kompatibel Rollup) dan [Oxc](../../05-lampiran/glosarium.md#oxc) untuk parsing, transformasi, dan minifikasi. Hasilnya adalah satu graf [ESM](../../05-lampiran/glosarium.md#esm) yang sederhana, HMR konsisten cepat, dan kebebasan plugin sangat tinggi. Trade-off-nya: Vite hanya mengurus bundel client dan aset; urusan routing server, SSR, atau header keamanan harus dirakit tim sendiri.

**Next.js 16.5 + Turbopack.** Next.js harus mengelola graf ganda yang saling terhubung: graf server untuk [RSC](../../05-lampiran/glosarium.md#rsc), Route Handler, dan [Server Actions](../../05-lampiran/glosarium.md#server-actions), serta graf client untuk pulau `"use client"`. Next.js 16.5 menjadikan Turbopack (engine inkremental berbasis Rust) sebagai default di `next dev` maupun `next build`. Caching inkrementalnya mencegah rebuild penuh saat hanya satu rute berubah. Trade-off-nya jelas: plugin Rollup/Vite tidak berjalan di Turbopack, opsi kustomisasi terkunci di `next.config.ts`, dan debugging batas serialisasi server-client terikat erat pada konvensi internal Next.js.

**Angular 22 + `@angular/build:application`.** Angular menempatkan compiler framework di pusat pipeline. Application Builder memadukan compiler [AOT](../../05-lampiran/glosarium.md#aot) Angular, [esbuild](../../05-lampiran/glosarium.md#esbuild) untuk bundling production, dan dev server Vite untuk HMR lokal. Developer nyaris tidak menyentuh konfigurasi bundler karena template HTML, dependency injection, style encapsulation, dan SSR sudah satu kontrak. Trade-off-nya adalah pembatasan akses plugin bundler tingkat rendah agar migrasi versi melalui `ng update` tetap stabil.

```mermaid
flowchart LR
    subgraph R["React 19.3 + Vite 8"]
        R1["TS/TSX + CSS"] --> R2["Oxc (Parse dan Transform)"]
        R2 --> R3["Rolldown (Dev dan Prod)"]
        R3 --> R4["SPA Dist + Source Map"]
    end

    subgraph N["Next.js 16.5 App Router"]
        N1["RSC dan Client Tree"] --> N2["Turbopack (Graf Ganda Rust)"]
        N2 --> N3["Bundle Server dan Proxy"]
        N2 --> N4["Chunk Client + RSC Payload"]
    end

    subgraph A["Angular 22 Application Builder"]
        A1["TS 6 + Template HTML"] --> A2["Angular AOT Compiler"]
        A2 --> A3["esbuild (Build) / Vite (Dev)"]
        A3 --> A4["Browser Bundle dan SSR"]
    end
```

| Dimensi | React 19.3 + Vite 8 | Next.js 16.5 App Router | Angular 22 (Signals dan Zoneless) |
|---|---|---|---|
| **Dev & HMR** | Vite 8 (Rolldown dan Oxc) | Turbopack (graf inkremental Rust) | Vite dev server + Angular compiler |
| **Build production** | Rolldown + Oxc minify | Turbopack (`next build`) | `@angular/build:application` (esbuild) |
| **Graf modul** | Satu graf client SPA | Graf ganda (server/RSC, proxy, client) | Terpadu (AOT, browser, opsional SSR) |
| **Kustomisasi plugin** | Tinggi (ekosistem Vite/Rollup) | Terbatas (`next.config.ts`) | Sengaja dibatasi demi stabilitas CLI |
| **Upgrade mayor** | Mandiri per paket | Terikat siklus rilis Next.js | Terpandu `ng update` dan skematik |

Membandingkan durasi cold build secara mentah sering menyesatkan: Next.js mengompilasi server bundle, manifest rute, dan payload RSC sekaligus, sedangkan Vite hanya menghasilkan aset statis (sehingga biaya build BFF terpisah tetap perlu dihitung bila dibandingkan secara adil). Di lapangan, tiga indikator praktis jauh lebih relevan bagi produktivitas harian: durasi **HMR saat file diedit berulang** (incremental rebuild), **konsumsi memori proses dev server** pada laptop developer berspesifikasi menengah, dan **stabilitas perilaku antara mode dev serta production**. Vite 8 unggul dalam kesederhanaan dan jejak memori ringan untuk SPA; Turbopack unggul menjaga rebuild inkremental tetap cepat pada ratusan rute App Router meski memakai cache disk yang lebih besar; Angular 22 unggul dalam konsistensi jangka panjang karena satu tim core merawat compiler AOT, CLI, dan integrasi dev server secara bersamaan.

### Type checking: TypeScript 7.0 native versus TypeScript 6.0 dan `strictTemplates`

Bundler cepat seperti Oxc, Turbopack, dan esbuild sengaja hanya melakukan type stripping—menghapus anotasi tipe tanpa memeriksa kebenaran semantik lintas file. Karena itu, build yang sukses tidak pernah menjamin kontrak tipe bebas error.

**React 19.3 + Vite 8** dan **Next.js 16.5** sudah dapat memakai **TypeScript 7.0** (compiler native berbasis Go). Kecepatan `tsc` meningkat drastis untuk pengecekan proyek besar di lokal maupun CI. Pengaturan [erasableSyntaxOnly](../../05-lampiran/glosarium.md#erasable-syntax-only) turut mendorong penulisan tipe bersih tanpa fitur runtime lama seperti `enum` atau namespace, sehingga kode selaras dengan mekanisme type stripping di Oxc dan Vitest. Namun, tim tetap perlu mengaudit kompatibilitas alat pendukung seperti generator OpenAPI, plugin ESLint berbasis tipe, atau skrip AST kustom yang masih bergantung pada compiler API JavaScript lama.

Sebaliknya, **Angular 22** tetap berada di **TypeScript 6.0** strict. Alasannya pragmatis: `@angular/compiler-cli` bergantung erat pada compiler API TypeScript untuk memvalidasi ekspresi template HTML melalui `strictTemplates`, `strictInjectionParameters`, dan `strictInputAccessModifiers`. Fitur tersebut memeriksa tipe binding properti, event emitter, directive, `@if`/`@for`, serta pipe secara statis sebelum kode sampai ke browser. Menjaga stabilitas keamanan template lebih penting daripada mengejar kecepatan compiler sebelum integrasi plugin benar-benar matang. Di sisi ergonomi, developer React dan Next.js cenderung menyukai sintaks JSX karena pemeriksaan tipe terjadi langsung dalam satu file `.tsx` tanpa perlu mempelajari aturan tambahan di template terpisah; sebaliknya, tim Angular enterprise menyukai pemisahan tegas antara template deklaratif dan logika kelas yang diawasi compiler. Apa pun generasinya, ketiga stack menuntut `strict: true`, `noUncheckedIndexedAccess` bila realistis, tanpa `any` implisit, dan langkah type checking wajib berdiri sendiri di CI.

### Piramida pengujian, batas runtime, dan strategi mocking

Ketiga stack kini bertemu di **[Vitest](../../05-lampiran/glosarium.md#vitest) 5**. Angular 22 menjadikannya runner default menggantikan Karma dan Jasmine demi eksekusi paralel cepat, dukungan ESM alami, dan keseragaman API lintas tim frontend. Meskipun runner-nya sama, batas lapisan tes tetap berbeda tajam.

**Logika murni.** Kalkulasi bisnis, schema Zod, store, dan mapper ACL di ketiga stack paling murah diuji dengan Vitest di environment `node`. Gunakan [fake timers](../../05-lampiran/glosarium.md#fake-timers) untuk logika cooldown atau backoff agar suite cepat dan deterministik.

**Komponen UI.** Di React + Vite, [Testing Library](../../05-lampiran/glosarium.md#testing-library) mendorong pengujian berbasis role dan teks yang terlihat pengguna. Di Next.js, Testing Library tetap tepat untuk pulau `"use client"`, namun `jsdom` tidak mensimulasikan siklus eksekusi RSC, `proxy.ts`, maupun cookie `HttpOnly` dari Server Action—sehingga memaksakan unit test DOM untuk komponen server hanya menghasilkan rasa aman palsu. Di Angular 22, mode zoneless membuat pengujian berbasis Signal jauh lebih bersih dibanding era `NgZone`; terlebih lagi, CDK **[ComponentHarness](../../05-lampiran/glosarium.md#component-harness)** membungkus interaksi widget (seperti dialog atau tabel Material) sehingga tes tidak rapuh saat DOM internal berubah saat upgrade.

**Mocking jaringan.** Mengapa memilih intercept di batas jaringan alih-alih me-mock fungsi repository? Ketika tim me-mock fungsi internal (`vi.mock('./api')`), mereka secara tidak sadar mematikan seluruh lapisan serialisasi JSON, header autentikasi, transformasi error RFC 9457, dan mekanisme retry. Di React dan Next.js client, **[MSW](../../05-lampiran/glosarium.md#msw) 3** mencegat permintaan tepat pada batas `fetch` sehingga lapisan transport tetap teruji secara utuh; bonusnya, handler MSW yang sama dapat dipakai ulang untuk development lokal saat endpoint backend belum selesai. Di Angular, `HttpTestingController` menawarkan presisi tinggi untuk pengujian unit service dan interceptor karena kita dapat menegaskan secara sinkron metode HTTP, payload body, header `Idempotency-Key`, lalu mengalirkan respons status `409` atau `422` beserta pemanggilan `httpMock.verify()` guna memastikan tidak ada request nyasar yang terlewat. Trade-off-nya, `HttpTestingController` hanya bekerja pada abstraksi `HttpClient` Angular dan tidak dipakai ulang saat menjalankan aplikasi di browser nyata—sehingga tim Angular tetap dapat memadukannya dengan MSW 3 untuk skenario integrasi atau demo UI tanpa backend.

**End-to-end.** Di puncak piramida, ketiga stack memakai **[Playwright](../../05-lampiran/glosarium.md#playwright)** dengan [web-first assertions](../../05-lampiran/glosarium.md#web-first-assertions) dan [Page Object Model](../../05-lampiran/glosarium.md#page-object-model). Pada Next.js, Playwright memiliki peran tak tergantikan karena menjadi satu-satunya lapisan yang memverifikasi RSC, `proxy.ts`, Server Actions, dan header HTTP melawan `next build && next start`.

```mermaid
flowchart TD
    subgraph P1["React 19.3 + Vite 8"]
        P1A["Playwright + axe-core (Dist Nginx)"] --> P1B["Vitest + RTL + MSW 3 (jsdom)"]
        P1B --> P1C["Vitest Unit (Domain, Zod, Util)"]
    end

    subgraph P2["Next.js 16.5 App Router"]
        P2A["Playwright (next build dan next start)"] --> P2B["Vitest + RTL + MSW 3 (Client Islands)"]
        P2B --> P2C["Vitest Unit (DAL Murni, Mapper)"]
    end

    subgraph P3["Angular 22 Zoneless"]
        P3A["Playwright + axe-core (Browser Prod)"] --> P3B["Vitest + ComponentHarness + HttpTestingController"]
        P3B --> P3C["Vitest Unit (Signal Store, RxJS)"]
    end
```

| Lapisan | React 19.3 + Vite 8 | Next.js 16.5 App Router | Angular 22 (Zoneless) |
|---|---|---|---|
| **Runner** | Vitest 5 (config Vite) | Vitest 5 (unit & Client) | Vitest 5 (default CLI) |
| **UI Test** | React Testing Library | RTL khusus `"use client"` | `TestBed` + `ComponentHarness` |
| **Mock HTTP** | MSW 3 (`fetch` boundary) | MSW 3 (Client); isolasi DAL | `HttpTestingController` + opsional MSW |
| **Server / Route** | Playwright + dist statis | Playwright + `next start` | Playwright + prod/SSR |

### Contoh konfigurasi dan batas eksekusi

Tiga cuplikan ilustratif berikut menunjukkan perbedaan default environment dan pola asersi di tiap stack:

```ts
// Pseudo-code, tidak untuk dijalankan
// React 19.3 + Vite 8: Vitest memakai ulang config Vite
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  test: { environment: 'jsdom', setupFiles: ['./src/test/setup-msw.ts'] },
});
```

```ts
// Pseudo-code, tidak untuk dijalankan
// Next.js 16.5: default node untuk DAL; RSC/proxy.ts diuji Playwright
export default {
  test: {
    include: ['src/**/*.test.{ts,tsx}'],
    exclude: ['e2e/**'],
    environment: 'node',
  },
};
```

```ts
// Pseudo-code, tidak untuk dijalankan
// Angular 22: ComponentHarness + HttpTestingController di Vitest 5
it('menangani konflik 409 saat pembatalan', async () => {
  const dialog = await loader.getHarness(CancelDialogHarness);
  await dialog.clickConfirm();

  const req = httpMock.expectOne('/api/transfers/tx-1/cancel');
  expect(req.request.method).toBe('POST');
  req.flush({ status: 409 }, { status: 409, statusText: 'Conflict' });

  expect(await dialog.getErrorMessage()).toContain('sudah diproses');
  httpMock.verify();
});
```

### Orkestrasi monorepo: Turborepo versus Nx

Ketika kode dibagi menjadi banyak aplikasi dan paket bersama, pilihan utama mengerucut ke **Turborepo** atau **Nx**. Turborepo berperan sebagai task runner ramping di atas `pnpm` workspaces: ia memparalelkan task di `turbo.json`, menyediakan remote cache, dan cocok dipadukan dengan `transpilePackages` di Next.js maupun paket FSD di React. Trade-off-nya: Turborepo tidak membawa generator atau penegakan boundary bawaan, sehingga tim perlu menambah [Biome](../../05-lampiran/glosarium.md#biome), ESLint, atau skrip cek terpisah.

Nx bertindak sebagai platform workspace menyeluruh dengan project graph berbasis AST, perintah `affected` presisi, generator standar, dan aturan `@nx/enforce-module-boundaries` berbasis tag (`feature`, `data-access`, `ui`, `util`). Di Angular dan tim beranggotakan 30+ engineer, keunggulan ini sangat terasa. Trade-off-nya adalah kurva belajar lebih tinggi dan potensi keterikatan pada executor Nx saat upgrade versi mayor.

| Kriteria | Turborepo + pnpm workspaces | Nx |
|---|---|---|
| **Fokus inti** | Orkestrasi task & remote cache tipis | Project graph, `affected`, generator |
| **Kurva belajar** | Rendah (`turbo.json` ringkas) | Menengah–tinggi |
| **Module boundary** | Via Biome, ESLint, atau skrip khusus | Bawaan (`@nx/enforce-module-boundaries`) |
| **Risiko lock-in** | Rendah | Lebih tinggi bila memakai executor khusus |

---

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Di Next.js 16.5, jangan mengandalkan unit test `jsdom` untuk memvalidasi alur penuh Server Component, `proxy.ts`, dan Server Action; wajib jalankan Playwright E2E melawan hasil `next build && next start` di CI.

1. **Pisahkan `typecheck`, `lint`, `test`, dan `build` di CI.** Jangan menganggap bundler native memvalidasi tipe secara penuh. Jalankan `tsc --noEmit` (TypeScript 7.0 di React/Next.js) dan pertahankan `strictTemplates: true` di Angular 22 sebagai gerbang wajib sebelum merge.
2. **Padukan Biome dan ESLint secara proporsional.** [Biome](../../05-lampiran/glosarium.md#biome) sangat cepat untuk formatting dan aturan dasar di React/Next.js, sementara aturan aksesibilitas khusus, template Angular, atau boundary kompleks sering tetap membutuhkan ESLint atau skrip khusus.
3. **Audit input environment variable pada remote cache dan proteksi secret.** Daftarkan `NEXT_PUBLIC_*`, `VITE_*`, dan flag build lain sebagai input hash di Turborepo atau Nx agar CI tidak pernah menyuntikkan artefak cache staging ke rilis production. Jangan pernah menyimpan kredensial rahasia atau private key di dalam variabel berawalan publik karena bundler akan menanamkan nilainya langsung ke dalam JavaScript client. Untuk aplikasi SPA yang di-build sekali lalu di-deploy lintas lingkungan, manfaatkan pola runtime config (seperti injeksi `env.js` di container Nginx) alih-alih melakukan rebuild per environment.
4. **Kunci dependensi dengan `pnpm install --frozen-lockfile`.** Isolasi `node_modules` mencegah [phantom dependency](../../05-lampiran/glosarium.md#phantom-dependency) sekaligus menghasilkan build deterministik untuk audit keamanan dan [SBOM](../../05-lampiran/glosarium.md#sbom).
5. **Amankan [source map](../../05-lampiran/glosarium.md#source-map) dan tegakkan [bundle budget](../../05-lampiran/glosarium.md#bundle-budget).** Unggah file `.map` ke tool observability lalu hapus dari output publik Nginx atau CDN, dan gagalkan CI jika ukuran chunk awal melewati batas yang disepakati.
6. **Otomatiskan aksesibilitas dan konvensi rilis.** Jalankan `@axe-core/playwright` pada alur kritis serta pakai [Conventional Commits](../../05-lampiran/glosarium.md#conventional-commits) agar changelog dan kenaikan versi terkendali.

---

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Menggunakan `tsconfig` yang mengizinkan `any` implisit atau mematikan `strictTemplates` di Angular menunda deteksi bug kontrak API dan kesalahan binding komponen hingga ke browser pengguna di production.

### 1. Menguji alur RSC dan `proxy.ts` hanya di `jsdom`

- **Keputusan salah:** Me-render komponen `async` Server Component di `jsdom` sambil memalsukan `cookies()` dan `headers()`.
- **Akibatnya:** Tes hijau padahal di production terjadi gagal serialisasi prop server-client, cookie `HttpOnly` tertimpa, atau DAL lupa memverifikasi sesi ulang.
- **Pendekatan benar:** Uji logika DAL murni di Vitest (`node`), uji pulau `"use client"` dengan Testing Library + MSW 3, dan verifikasi alur penuh lewat Playwright terhadap `next build && next start`.

### 2. Mem-build cepat tanpa menjalankan type checker di CI

- **Keputusan salah:** Pipeline hanya menjalankan `vite build`, melewati type check di Next.js, atau menonaktifkan `strictTemplates` saat migrasi Angular.
- **Akibatnya:** Kesalahan nama properti DTO, signal input, atau potensi `undefined` lolos hingga ter-deploy karena bundler hanya melakukan type stripping.
- **Pendekatan benar:** Wajibkan langkah `typecheck` eksplisit (memanfaatkan kecepatan TypeScript 7.0 di React/Next.js) dan kompilasi `strictTemplates` di Angular pada setiap pull request.

### 3. Menguji detail implementasi dan me-mock terlalu dalam

- **Keputusan salah:** Memanggil `vi.mock()` pada client API internal, menegaskan class CSS utility, atau memanipulasi field `private` komponen Angular di `TestBed`.
- **Akibatnya:** Refactor kecil merusak puluhan tes, sementara bug transport seperti hilangnya header auth atau salah parsing RFC 9457 tidak pernah tertangkap.
- **Pendekatan benar:** Uji dari sudut pandang pengguna dan batas protokol memakai Testing Library, MSW 3 di level `fetch`, serta CDK `ComponentHarness` dan `HttpTestingController` di Angular.

### 4. Barrel file berlapis tanpa penegakan module boundary

- **Keputusan salah:** Mengekspor ulang semua modul lewat rantai `index.ts` tanpa aturan arah impor antar-layer.
- **Akibatnya:** Timbul [circular dependency](../../05-lampiran/glosarium.md#circular-dependency), tree-shaking gagal sehingga bundle membengkak, dan cache monorepo terus invalid.
- **Pendekatan benar:** Terapkan dependensi searah (`feature -> data-access/ui/util`) dan tegakkan otomatis lewat `@nx/enforce-module-boundaries` atau skrip `lint:boundaries`.

---

## Di dunia nyata

Ketiga proyek capstone handbook ini memperlihatkan konvergensi sekaligus perbedaan praktis toolchain modern:

- **AntreRapi Console (`PT Antre Rapi Nusantara`, `*.antrerapi.test`):** Menggunakan **React 19.3 + Vite 8 + TypeScript 7.0 strict**. Rolldown dan Oxc memberi feedback cepat saat membangun layar kalender booking dan UI operasional. Repositori memadukan [FSD](../../05-lampiran/glosarium.md#fsd) dengan Turborepo (`@antrerapi/ui`), Vitest 5 + Testing Library + MSW 3 (termasuk uji error `409`/`422` RFC 9457), Playwright + `@axe-core/playwright`, serta image Nginx non-root berbasis runtime config (`env.js`).
- **NusaMarket (`PT Nusa Niaga Digital`, `*.nusamarket.test`):** Menggunakan **Next.js 16.5 (App Router) + React 19.3 + TypeScript 7.0 strict** dengan Turbopack. Turborepo memisahkan `@nusamarket/contracts` dan `@nusamarket/ui` memakai `transpilePackages`. Pengujian membagi tanggung jawab secara tegas: Vitest 5 untuk DAL murni, RTL + MSW 3 untuk pulau Client, serta Playwright melawan `next build && next start` guna memverifikasi `proxy.ts`, header `Cache-Control`, dan checkout, lalu di-deploy sebagai Docker `output: "standalone"` non-root.
- **FinCore Portal (`Bank Nusantara Digital`, `*.fincore.test`):** Menggunakan **Angular 22 (Standalone, Signals, Zoneless, `OnPush` default) + TypeScript 6.0 strict**. Vitest 5 menggantikan Karma sebagai runner default CLI, dipasangkan dengan CDK `ComponentHarness` untuk tabel/dialog maker-checker Angular Material 22 dan Playwright E2E. Batas layer `feature -> data-access/ui/util` ditegakkan melalui `pnpm run lint:boundaries` yang selaras dengan `@nx/enforce-module-boundaries`.

**Realitas tim engineering Indonesia.** Di lapangan, keputusan toolchain tidak semata ditentukan oleh angka benchmark sintetis, melainkan oleh tiga kendala harian yang sangat nyata. Pertama, **anggaran menit CI dan infrastruktur**: banyak startup maupun perusahaan skala menengah berjalan pada kuota GitHub Actions atau GitLab Runner terbatas, sehingga remote cache Turborepo/Nx, eksekusi `affected`, dan pemisahan suite E2E kritis pada PR versus suite penuh pada jadwal nightly menghasilkan penghematan biaya bulanan langsung. Kedua, **komposisi tim yang heterogen**: ketika tim merekrut engineer lintas latar belakang dalam tempo cepat, keseragaman Vitest 5 dan Playwright menekan biaya onboarding antar-proyek secara signifikan dibandingkan mempertahankan konfigurasi Jest, Karma, dan plugin bundler kustom buatan internal. Ketiga, **realitas migrasi legacy dan kepatuhan regulasi**: di sektor perbankan, asuransi, dan enterprise, masih banyak sistem hidup di atas Webpack, CRA, atau Angular lawas berbasis Karma. Pendekatan yang paling minim risiko bukanlah rewrite serentak, melainkan migrasi bertahap—memindahkan runner tes ke Vitest, mengaktifkan aturan `strict` pada file baru, mengunci lockfile untuk jejak audit SBOM, serta mencatat konsekuensi setiap transisi di dalam ADR sebelum mengganti bundler utama.

---

## Latihan

1. **[Dasar] Pemetaan batas eksekusi untuk satu fitur lintas stack**
   Buat tabel perbandingan toolchain untuk fitur "Pembatalan Booking/Transaksi" (form alasan, `POST` idempoten, dialog konfirmasi) di AntreRapi Console, NusaMarket, dan FinCore Portal yang mencakup dev server, type checking, unit/komponen test, mock HTTP, dan E2E.
   - *Kriteria selesai:* Ketiga stack terisi lengkap, tahap transpilation dibedakan dari type checking, alasan wajibnya `next start` di Next.js dijelaskan, serta perbedaan MSW 3 versus `HttpTestingController` tertulis jelas.

2. **[Menengah] Rencana migrasi bertahap dari Karma dan Webpack**
   Susun strategi migrasi 3 tahap untuk portal asuransi yang memiliki dua aplikasi Angular lama (Karma/Jasmine) dan satu dashboard React (Webpack/Jest) agar rilis mingguan tetap berjalan.
   - *Kriteria selesai:* Urutan migrasi (test runner, `strict`, bundler) dijelaskan beserta alasan risiko, tersedia mitigasi tiap tahap, dan tercantum minimal tiga metrik terukur sebelum-sesudah (durasi CI, waktu tes lokal, tingkat flaky).

3. **[Menengah] ADR pemilihan Turborepo versus Nx**
   Tulis [ADR](../../05-lampiran/glosarium.md#adr) satu halaman untuk fintech beranggotakan 32 frontend engineer dalam 5 squad (2 app Next.js, 1 app Angular back-office, 2 paket UI/kontrak bersama) yang membandingkan Turborepo + Biome/skrip boundary versus Nx.
   - *Kriteria selesai:* ADR memuat Konteks, Opsi, Keputusan tegas, Konsekuensi positif dan negatif, serta aturan konkret pencegahan circular dependency lintas squad.

4. **[Tantangan] Desain pipeline CI di bawah 6 menit**
   Rancang diagram alur Mermaid pipeline CI monorepo dengan target durasi PR check di bawah 6 menit tanpa mengorbankan keamanan tipe maupun E2E alur kritis.
   - *Kriteria selesai:* Pipeline memisahkan `install --frozen-lockfile`, `typecheck`, `lint/boundaries`, `test` (Vitest), `build`, dan `e2e` (Playwright + axe-core), mencantumkan invalidasi cache env var, serta prosedur unggah source map tertutup.

---

## Ringkasan

- Vite 8 (Rolldown dan Oxc), Turbopack di Next.js 16.5, dan `@angular/build:application` berbasis esbuild sama-sama memakai engine native, namun berbeda jumlah graf modul dan ruang kustomisasi plugin.
- Bundler cepat tidak menggantikan type checker: React/Vite dan Next.js dapat mengadopsi TypeScript 7.0 native, sementara Angular 22 bertahan di TypeScript 6.0 demi stabilitas `strictTemplates`.
- Vitest 5 menjadi standar lintas ketiga ekosistem dan menggantikan Karma/Jasmine sebagai default CLI Angular 22.
- Pilih lapisan pengujian sesuai runtime: RTL + MSW 3 untuk SPA dan pulau Client Next.js, `ComponentHarness` + `HttpTestingController` untuk stabilitas unit Angular, dan Playwright melawan `next start` untuk memverifikasi RSC serta `proxy.ts`.
- Turborepo meminimalkan friksi di monorepo ramping, sedangkan Nx unggul ketika tim multi-squad membutuhkan `affected` presisi dan `@nx/enforce-module-boundaries` bawaan.
- Barrel file berlapis tanpa penegakan boundary merusak tree-shaking, memicu circular dependency, dan menggagalkan caching monorepo.
- Di Indonesia, keputusan toolchain perlu menimbang anggaran CI, heterogenitas skill tim, migrasi bertahap, serta kebutuhan audit SBOM dan proteksi source map.

---

## Referensi resmi

- [Vite Documentation: Guide & Rolldown](https://vite.dev/guide/)
- [Vitest Documentation: Guide](https://vitest.dev/guide/)
- [Next.js Documentation: Testing](https://nextjs.org/docs/app/guides/testing)
- [Angular Documentation: Testing](https://angular.dev/guide/testing)
- [React Documentation: Build a React App from Scratch](https://react.dev/learn/build-a-react-app-from-scratch)
- [Playwright Documentation: Best Practices](https://playwright.dev/docs/best-practices)
- [MSW Documentation](https://mswjs.io/docs/)
- [TypeScript Documentation: TSConfig Reference](https://www.typescriptlang.org/tsconfig/)
- [Turborepo Documentation](https://turborepo.com/docs)
- [Nx Documentation: Enforce Module Boundaries](https://nx.dev/features/enforce-module-boundaries)
- [web.dev: Performance Budgets](https://web.dev/articles/performance-budgets-101)

---

**Navigasi:** [← P06 · Security, SSR & Hydration Model](../P06-security-ssr-dan-hydration/README.md) · [Perbandingan](../README.md) · [Silabus](../../SILABUS.md) · [P08 · Benchmark Bundle Size, CWV & Footprint →](../P08-benchmark-bundle-size-cwv-dan-footprint/README.md)
