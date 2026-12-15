<!-- status:draft -->
# Glosarium istilah

> Glosarium awal (Fase 0) · Diperbarui setiap kali sebuah modul memperkenalkan istilah baru

← [Lampiran](README.md) · [Silabus](../SILABUS.md)

## Cara memakai glosarium ini

Glosarium ini adalah kamus bersama untuk seluruh materi: fondasi, ketiga track (React, Next.js, Angular), capstone, dan modul perbandingan. Definisinya sengaja dibuat singkat. Penjelasan lengkap, contoh kode, dan trade-off ada di modul yang membahasnya.

- **Cari berdasarkan huruf awal.** Pakai [daftar huruf](#daftar-huruf) di bawah, atau `Ctrl+F` di browser dan preview Markdown VS Code.
- **Singkatan diurutkan menurut bentuk yang paling sering diucapkan.** Contoh: BFF ada di huruf B (bukan "Backend-for-Frontend"), XSS ada di huruf X. Bentuk panjangnya ditulis di dalam kurung.
- **Baris "Di tiga framework"** memberi padanan konkret di React, Next.js, dan Angular. Padanan ini adalah titik awal untuk mencari di dokumentasi resmi, bukan klaim bahwa ketiganya bekerja persis sama. Kalau salah satu framework tidak punya padanan bawaan, hal itu disebutkan.
- **Baris "Lihat juga"** menautkan istilah yang saling berkaitan untuk membangun peta konsep.
- **Istilah domain dan regulasi Indonesia** (NIK, NPWP, QRIS, SNAP BI, UU PDP, dan sebagainya) dikumpulkan dalam satu tabel di [bagian akhir](#istilah-domain-dan-regulasi-indonesia).

> [!NOTE]
> Glosarium ini akan terus bertambah. Sesuai [panduan penulisan](../PANDUAN-PENULISAN.md) bagian 2.5, setiap istilah penting yang pertama kali muncul di sebuah modul harus didefinisikan di modul tersebut dan ditambahkan ke sini.

### Ringkasan aturan istilah

Aturan lengkapnya ada di [PANDUAN-PENULISAN.md bagian 2](../PANDUAN-PENULISAN.md#2-bahasa-dan-istilah). Intinya:

1. **Patokan:** kalau developer Indonesia mengucapkannya dalam bahasa Inggris saat daily standup, tulis dalam bahasa Inggris.
2. **Tanpa terjemahan paksa:** tulis interface/UI (bukan antarmuka), library (bukan pustaka), framework (bukan kerangka kerja), query (bukan kueri), database (bukan basis data), exception (bukan pengecualian).
3. **Imbuhan Indonesia + istilah Inggris dipisah tanda hubung:** di-render, di-hydrate, di-cache, di-deploy, di-subscribe, meng-commit.
4. **Tanpa jamak Inggris:** "beberapa component", bukan "beberapa components".
5. **Backtick untuk kode:** identifier, nama file, dan perintah ditulis seperti `useState`, `proxy.ts`, `input.required()`. Nama produk tidak memakai backtick: React, Next.js, Angular, Vite, TypeScript.

## Daftar huruf

[A](#a) · [B](#b) · [C](#c) · [D](#d) · [E](#e) · [F](#f) · [G](#g) · [H](#h) · [I](#i) · [L](#l) · [M](#m) · [N](#n) · [O](#o) · [P](#p) · [Q](#q) · [R](#r) · [S](#s) · [T](#t) · [U](#u) · [V](#v) · [W](#w) · [X](#x) · [Z](#z) · [Istilah domain dan regulasi Indonesia](#istilah-domain-dan-regulasi-indonesia)

---

<a id="a"></a>

## A

<a id="abac"></a>**ABAC** (Attribute-Based Access Control) — Model otorisasi berbasis atribut dinamis (misalnya pemilik data, cabang outlet, atau batas nominal transaksi), melengkapi role statis RBAC.

- Lihat juga: [RBAC](#rbac)

<a id="abort-controller"></a>**AbortController / AbortSignal** — Web API standar untuk membatalkan operasi asinkron seperti `fetch` atau event listener secara deterministik guna mencegah kebocoran memori dan race condition.

- Lihat juga: [Race condition](#race-condition)

<a id="acl"></a>**ACL** (Anti-Corruption Layer) — Lapisan penerjemah (mapper) yang mengisolasi model domain frontend dari perubahan skema DTO backend eksternal.

<a id="adr"></a>**ADR** (Architecture Decision Record) — Dokumen ringkas berisi konteks, keputusan arsitektur, opsi yang dipertimbangkan, serta trade-off dan konsekuensinya.

<a id="aot"></a>**AOT** (Ahead-of-Time Compilation) — Kompilasi template HTML dan komponen Angular menjadi instruksi JavaScript pada saat build time (bukan di browser), menghasilkan bundle lebih cepat dan type checking saat compile.

<a id="app-router"></a>**App Router** — Sistem routing berbasis folder di Next.js (`app/`) yang mengadopsi React Server Components sebagai default, nested layout, streaming `Suspense`, Server Actions, dan Route Handlers.

- Lihat juga: [File-based routing](#file-based-routing), [RSC](#rsc), [Proxy (Next.js)](#proxy-nextjs)

<a id="aria"></a>**ARIA** (Accessible Rich Internet Applications) — Atribut HTML (`role`, `aria-expanded`, `aria-live`) untuk menjelaskan peran dan state komponen UI dinamis kepada teknologi bantu seperti screen reader.

- Lihat juga: [WCAG](#wcag), [Focus trap](#focus-trap)

<a id="async-validator"></a>**Async validator** — Fungsi validasi form yang melakukan pemeriksaan ke backend (misalnya cek keunikan CIF atau email) secara asinkron.

---

<a id="b"></a>

## B

<a id="backpressure"></a>**Backpressure** — Strategi mengendalikan aliran data berkecepatan tinggi (seperti WebSocket ratusan pesan per detik) agar tidak membanjiri UI maupun memori browser, misalnya melalui throttling atau buffer berjeda waktu.

- Di tiga framework: React: throttling/batching state di hook atau TanStack Query; Next.js: throttling di Client island pemanggil stream; Angular: operator RxJS seperti `bufferTime` dan `auditTime` sebelum memperbarui Signal.
- Lihat juga: [WebSocket](#websocket), [SSE](#sse)

<a id="barrel-file"></a>**Barrel file** — File `index.ts` yang mengekspor ulang simbol dari modul internal untuk membentuk public API terkelola; berbahaya bila disalahgunakan secara berlapis karena dapat memicu circular dependency dan merusak tree-shaking.

- Lihat juga: [Circular dependency](#circular-dependency), [Tree-shaking](#tree-shaking)

<a id="bff"></a>**BFF** (Backend-for-Frontend) — Layanan backend perantara khusus untuk satu UI web atau mobile guna mengorkestrasi API, menyembunyikan secret, dan menyimpan session cookie aman.

- Di tiga framework: React (SPA): berdiri sebagai service eksternal (misalnya NestJS/ASP.NET Core); Next.js: Route Handlers (`route.ts`) dan `proxy.ts` bawaan berfungsi langsung sebagai layer BFF tipis; Angular: berkomunikasi dengan BFF eksternal atau server `@angular/ssr`.
- Lihat juga: [HttpOnly cookie](#httponly-cookie), [PKCE](#pkce), [Route Handler](#route-handler)

<a id="biome"></a>**Biome** — Toolchain terpadu berbahasa Rust untuk memformat (formatter) dan memeriksa aturan kode (linter) JavaScript/TypeScript/CSS dengan eksekusi cepat sebagai alternatif gabungan ESLint dan Prettier.

<a id="box-model"></a>**Box model** — Model geometris CSS yang memandang setiap elemen sebagai kotak empat lapis dari dalam ke luar (content, padding, border, margin); menggunakan `box-sizing: border-box` agar lebar deklaratif mencakup padding dan border.

- Lihat juga: [Margin collapse](#margin-collapse), [Layout / Reflow](#layout-reflow)

<a id="branded-type"></a>**Branded type** — Teknik tipe nominal di TypeScript (`string & { readonly __brand: unique symbol }`) tanpa overhead runtime untuk mencegah tertukarnya dua ID bertipe sama (`CustomerId` vs `AccountId`).

<a id="brotli"></a>**Brotli** — Algoritma kompresi HTTP modern yang umumnya menghasilkan file bundle JavaScript dan CSS statis lebih kecil dibanding Gzip saat disajikan oleh CDN atau reverse proxy Nginx.

<a id="bundle-budget"></a>**Bundle budget** — Batas ukuran maksimal file JavaScript atau CSS hasil build yang ditegakkan otomatis di CI.

- Di tiga framework: React/Next.js: alat seperti `size-limit` atau Next.js bundle analyzer di CI; Angular: konfigurasi `budgets` bawaan di `angular.json`.
- Lihat juga: [Tree-shaking](#tree-shaking), [Code splitting](#code-splitting)

---

<a id="c"></a>

## C

<a id="cache-components"></a>**Cache Components** — Model caching opt-in Next.js 16 (`cacheComponents: true` di `next.config.ts`) dengan direktif `"use cache"` di level file, komponen, atau fungsi, disertai tagging eksplisit (`cacheTag`, `revalidateTag`, `updateTag`).

- Lihat juga: [ISR](#isr), [PPR](#ppr)

<a id="cache-control"></a>**Cache-Control** — Header HTTP yang mengatur siapa boleh menyimpan salinan respons (browser atau CDN lewat `public`/`private`) dan berapa lama konten dianggap fresh (`max-age`, `s-maxage`, `stale-while-revalidate`, `no-store`).

- Lihat juga: [ETag](#etag), [Vary header](#vary-header)

<a id="call-stack"></a>**Call stack** — Struktur data LIFO di engine JavaScript yang mencatat konteks eksekusi fungsi sinkron yang sedang berjalan.

- Lihat juga: [Event loop](#event-loop)

<a id="cascade-layers"></a>**Cascade layers (`@layer`)** — Fitur CSS modern untuk mengontrol prioritas spesifisitas antar-lapisan CSS (token, reset, komponen UI, utility) secara deterministik tanpa perang `!important`.

<a id="change-detection"></a>**Change detection** — Mekanisme Angular memeriksa perubahan state untuk memperbarui DOM (berevolusi dari `Eager`/`Default` Zone.js → `OnPush` → Zoneless dengan local view check berbasis Signals yang menjadi default di Angular 22).

- Lihat juga: [Signal](#signal), [Zoneless](#zoneless), [NgZone](#ngzone)

<a id="circular-dependency"></a>**Circular dependency** — Dua modul atau lebih yang saling mengimpor satu sama lain; sering menyebabkan nilai `undefined` saat runtime dan menghambat tree-shaking.

- Lihat juga: [Barrel file](#barrel-file)

<a id="client-component"></a>**Client component** — Komponen React dalam arsitektur RSC (ditandai direktif `"use client"` di baris pertama file) yang di-hydrate di browser untuk menangani interaktivitas seperti state, hook browser, dan event handler.

- Lihat juga: [Server Component](#server-component), [RSC](#rsc), [Hydration](#hydration)

<a id="closure"></a>**Closure** — Kemampuan fungsi mengingat dan mengakses variabel dari lexical scope tempat ia dibuat meskipun fungsi luarnya sudah selesai berjalan.

- Lihat juga: [Stale closure](#stale-closure)

<a id="cls"></a>**CLS** (Cumulative Layout Shift) — Metrik Core Web Vitals yang mengukur seberapa sering elemen halaman bergeser tiba-tiba selama pemuatan (target `<= 0.1`).

- Lihat juga: [INP](#inp), [LCP](#lcp)

<a id="code-splitting"></a>**Code splitting** — Memecah bundle aplikasi menjadi chunk kecil yang diunduh hanya ketika rute atau fitur tertentu dibuka (lazy loading).

- Di tiga framework: React (Vite): `React.lazy()` + dynamic `import()` route; Next.js: code splitting otomatis per route segmen App Router & `next/dynamic`; Angular: `loadComponent` / `loadChildren` di router serta `@defer` blocks di template.
- Lihat juga: [Tree-shaking](#tree-shaking), [Bundle budget](#bundle-budget)

<a id="cold-observable"></a>**Cold observable** — Observable RxJS yang baru memulai eksekusinya saat di-subscribe dan menghasilkan eksekusi independen bagi setiap subscriber (misalnya `HttpClient.get`).

- Lihat juga: [Hot observable](#hot-observable)

<a id="command-pattern"></a>**Command pattern** — Pola desain yang membungkus aksi mutasi state ke objek pasangan `execute` dan `undo` sehingga aplikasi mendukung fitur Undo/Redo secara aman dan immutable.

- Lihat juga: [Immutability](#immutability), [Facade pattern](#facade-pattern)

<a id="component-harness"></a>**ComponentHarness** — Abstraksi Page Object resmi dari Angular CDK (`@angular/cdk/testing`) untuk menguji komponen UI kompleks tanpa terikat pada struktur DOM internalnya.

<a id="composite"></a>**Composite (browser pipeline)** — Tahap akhir browser rendering pipeline di GPU yang menggabungkan layer bitmap; animasi `transform` dan `opacity` berjalan di tahap ini tanpa memicu Layout atau Paint ulang.

- Lihat juga: [CRP](#crp), [Layout / Reflow](#layout-reflow)

<a id="compound-component"></a>**Compound component** — Pola desain UI ketika komponen induk dan anak-anaknya (`<Accordion>` + `<Accordion.Item>`) berbagi state secara implisit melalui Context atau Dependency Injection.

<a id="concurrency"></a>**Concurrency / Concurrent rendering** — Kemampuan React Fiber memprioritaskan interaksi mendesak (ketikan pengguna) di atas pembaruan UI berat melalui `useTransition` dan `useDeferredValue`.

- Lihat juga: [Fiber](#fiber)

<a id="container-query"></a>**Container query (`@container`)** — Fitur CSS agar komponen merespons ukuran kontainer induknya, bukan lebar layar viewport keseluruhan.

<a id="content-projection"></a>**Content projection** — Mekanisme Angular (`<ng-content>`) untuk menyisipkan markup HTML dari komponen parent ke slot di dalam komponen child.

<a id="controlled-vs-uncontrolled"></a>**Controlled vs Uncontrolled component** — Perbedaan cara mengelola nilai elemen form: controlled memakai state framework (`value` + `onChange`) untuk validasi/reaksi tiap ketikan, sedangkan uncontrolled menyerahkan nilai ke DOM dan membacanya saat submit via `FormData` atau ref.

- Di tiga framework: React (`value`/`onChange` vs `defaultValue`/`FormData`), Next.js (Client Components controlled/RHF atau `<form action>` uncontrolled), Angular (Reactive Forms `FormControl` vs template-driven `ngModel`).
- Lihat juga: [Form Actions](#form-actions), [Zod](#zod)

<a id="control-value-accessor"></a>**ControlValueAccessor (CVA)** — Interface Angular yang menjembatani komponen input custom agar dapat terikat dengan Reactive Forms maupun `ngModel`.

<a id="conventional-commits"></a>**Conventional Commits** — Konvensi format pesan commit `type(scope?): deskripsi` (`feat`, `fix`, `refactor`, `!` / `BREAKING CHANGE:`) agar riwayat Git mudah dibaca sekaligus mengotomatisasi kenaikan versi SemVer dan CHANGELOG di CI.

- Lihat juga: [Git rebase](#git-rebase), [ADR](#adr)

<a id="core-web-vitals"></a>**Core Web Vitals** — Tiga metrik pengalaman pengguna resmi dari web.dev untuk mengukur kecepatan pemuatan ([LCP](#lcp) `<= 2500 ms`), kelincahan interaksi ([INP](#inp) `<= 200 ms`), dan kestabilan visual ([CLS](#cls) `<= 0.1`) di lapangan pada persentil ke-75.

- Lihat juga: [LCP](#lcp), [INP](#inp), [CLS](#cls), [TTFB](#ttfb)

<a id="cors"></a>**CORS** (Cross-Origin Resource Sharing) — Mekanisme header HTTP dari server yang mengizinkan browser pada origin berbeda membaca respons API.

- Lihat juga: [SOP](#sop)

<a id="crp"></a>**CRP** (Critical Rendering Path) — Urutan langkah browser mengubah HTML, CSS, dan JavaScript menjadi piksel di layar (DOM → CSSOM → Render Tree → Layout → Paint → Composite).

- Lihat juga: [Layout / Reflow](#layout-reflow), [Composite](#composite)

<a id="cva"></a>**Class Variance Authority (`cva`)** — Library ringan untuk mendefinisikan varian komponen UI terketik TypeScript (`variant`, `size`, `defaultVariants`) yang menghasilkan string class Tailwind secara deklaratif dan dipadukan dengan `tailwind-merge`.

- Lihat juga: [Tailwind CSS](#tailwind-css), [Headless UI](#headless-ui)

<a id="csp"></a>**CSP** (Content Security Policy) — Header keamanan HTTP yang membatasi sumber script, style, base URI, dan frame yang diizinkan berjalan di browser untuk memitigasi XSS.

- Lihat juga: [Trusted Types](#trusted-types), [XSS](#xss)

<a id="csr"></a>**CSR** (Client-Side Rendering) — Pola rendering di mana server mengirim shell HTML minimal dan seluruh UI dibangun oleh JavaScript di browser (pola bawaan React + Vite SPA).

- Lihat juga: [SSR](#ssr), [Hydration](#hydration)

<a id="csrf"></a>**CSRF** (Cross-Site Request Forgery) — Serangan di mana situs pihak ketiga memaksa browser korban mengirim request membawa cookie sesi yang sedang aktif ke situs target.

<a id="css-custom-properties"></a>**CSS Custom Properties** — Variabel CSS dinamis (`--nama-token`) yang mewarisi nilai sepanjang pohon DOM saat runtime dan dapat diubah secara instan tanpa kompilasi ulang, ideal untuk sistem design tokens Light/Dark theme.

- Lihat juga: [Cascade layers](#cascade-layers), [Design tokens](#design-tokens)

<a id="css-grid"></a>**CSS Grid** (`display: grid`) — Sistem tata letak CSS dua dimensi untuk mengontrol baris dan kolom bersamaan, mendukung `grid-template-areas`, ukuran responsif `minmax()`, serta pelurusan baris turunan lewat Subgrid.

- Lihat juga: [Flexbox](#flexbox), [Subgrid](#subgrid)

<a id="css-in-js"></a>**CSS-in-JS** — Pendekatan styling (seperti `styled-components` atau Emotion) yang menulis CSS di dalam kode JavaScript dan sering menyuntikkan tag `<style>` saat runtime, sehingga menambah ukuran bundle dan overhead render dibanding utilitas build-time seperti Tailwind CSS 4.

- Lihat juga: [Tailwind CSS](#tailwind-css), [Design tokens](#design-tokens)

<a id="cursor-pagination"></a>**Cursor pagination** — Teknik paginasi berbasis penanda buram (`base64url` dari ID atau pasangan waktu+ID item terakhir) sehingga sisipan baris baru di awal daftar tidak pernah menggeser atau menduplikasi item pada halaman berikutnya.

- Lihat juga: [Idempotency key](#idempotency-key), [ACL](#acl)

---

<a id="d"></a>

## D

<a id="data-access-layer"></a>**Data Access Layer (DAL)** — Modul khusus sisi server (ditandai `"server-only"` di Next.js) yang memusatkan autentikasi ulang sesi, pemanggilan data backend/database, serta pemetaan DTO aman sebelum data diteruskan ke komponen UI.

- Lihat juga: [ACL](#acl), [Server Component](#server-component)

<a id="debounce"></a>**Debounce** — Menunda eksekusi fungsi hingga pengguna berhenti memicu event selama jeda waktu tertentu (misalnya 300ms pada kotak pencarian).

- Lihat juga: [Throttle](#throttle)

<a id="dependency-injection"></a>**Dependency injection (DI)** — Pola desain ketika sebuah komponen atau service menerima dependensinya dari luar (container/injector) alih-alih membuat instansinya sendiri.

- Di tiga framework: React: lewat props, Context API, atau hook parameter; Next.js: parameter modul/DAL di server dan Context di Client tree; Angular: injector hierarkis bawaan via `inject()`, `@Service()`, dan `InjectionToken`.
- Lihat juga: [InjectionToken](#injection-token), [IoC](#ioc)

<a id="derived-state"></a>**Derived state** — Nilai yang dapat dihitung sepenuhnya dari state atau props lain; harus dihitung langsung saat render atau memakai `computed()` (Signals), bukan disalin lewat `useEffect`/`effect()`.

- Lihat juga: [Effect](#effect)

<a id="design-tokens"></a>**Design tokens** — Variabel nilai desain atomik dan semantik (`--surface-canvas`, `--action-primary-bg`) yang dibagikan lintas tema dan framework.

<a id="discriminated-union"></a>**Discriminated union** — Gabungan tipe TypeScript dengan satu properti pembeda literal (tag) untuk memodelkan state UI secara ketat dan mencegah impossible state.

- Lihat juga: [Exhaustiveness checking](#exhaustiveness-checking), [FSM](#fsm)

<a id="document-fragment"></a>**DocumentFragment** — Kontainer DOM virtual ringan di memori yang menampung kumpulan node DOM anak sebelum disisipkan sekaligus ke DOM utama untuk meminimalkan mutasi pohon elemen.

- Lihat juga: [Layout / Reflow](#layout-reflow)

<a id="dompurify"></a>**DOMPurify** — Library sanitasi HTML standar industri berbasis parser DOM browser untuk menghapus tag maupun atribut berbahaya (`<script>`, `onerror=`, URL `javascript:`) sebelum HTML eksternal disisipkan via `dangerouslySetInnerHTML`.

- Lihat juga: [XSS](#xss), [CSP](#csp), [Trusted Types](#trusted-types)

<a id="dom-sanitizer"></a>**DomSanitizer** — Layanan keamanan bawaan Angular yang membersihkan HTML atau URL berpotensi berbahaya sebelum di-render di DOM.

- Lihat juga: [XSS](#xss), [Trusted Types](#trusted-types)

---

<a id="e"></a>

## E

<a id="effect"></a>**Effect (`useEffect` / Angular `effect`)** — Mekanisme menjalankan side effect eksternal terhadap state UI atau DOM, bukan tempat menyinkronkan derived state.

- Lihat juga: [Derived state](#derived-state)

<a id="erasable-syntax-only"></a>**Erasable syntax** (`erasableSyntaxOnly`) — Aturan konfigurasi TypeScript agar kode hanya memakai sintaks tipe yang dapat dihapus langsung oleh runtime seperti Node.js 26 LTS tanpa kompilasi perantara (menolak `enum`, `namespace` runtime, dan parameter properti di constructor).

- Lihat juga: [ESM](#esm)

<a id="error-boundary"></a>**Error boundary** — Komponen React (class atau `react-error-boundary`) yang menangkap error JavaScript pada subtree anaknya agar aplikasi tidak mengalami crash total menjadi layar putih.

- Di tiga framework: React: `<ErrorBoundary>` (`react-error-boundary`); Next.js: konvensi file `error.tsx` dan `global-error.tsx`; Angular: global `ErrorHandler` class terpusat.

<a id="esbuild"></a>**esbuild** — Bundler dan transpiler JavaScript/TypeScript cepat berbasis Go yang menggerakkan pre-bundling development Vite v7 ke bawah (digantikan Rolldown dan Oxc pada Vite 8) serta Application Builder Angular modern.

- Lihat juga: [Rolldown](#rolldown), [Vite](#vite)

<a id="esm"></a>**ESM** (ECMAScript Modules) — Sistem modul statis standar JavaScript (`import`/`export`) yang memungkinkan analisis tree-shaking saat build.

- Lihat juga: [Tree-shaking](#tree-shaking)

<a id="etag"></a>**ETag** (Entity Tag) — Identifier versi respons HTTP (umumnya hash isi konten) untuk validasi bersyarat via header `If-None-Match`; mengembalikan `304 Not Modified` tanpa payload penuh bila konten belum berubah.

- Lihat juga: [Cache-Control](#cache-control), [Vary header](#vary-header)

<a id="event-bubbling"></a>**Event bubbling** — Fase propagasi event DOM ketika event dari elemen target merambat naik melewati leluhurnya hingga `document` dan `window`, menjadi dasar pola event delegation.

- Lihat juga: [Event delegation](#event-delegation)

<a id="event-delegation"></a>**Event delegation** — Teknik memasang satu event listener di elemen pembungkus induk dan mengidentifikasi elemen pemicu melalui `event.target.closest(...)` agar tetap bekerja pada item dinamis serta hemat memori.

- Lihat juga: [Event bubbling](#event-bubbling)

<a id="event-loop"></a>**Event loop** — Mekanisme penjadwalan runtime JavaScript yang mengoordinasikan Call Stack, Web APIs, Microtask Queue, Macrotask Queue, dan Render Frame.

- Lihat juga: [Call stack](#call-stack), [Microtask queue](#microtask-queue), [Macrotask](#macrotask)

<a id="event-replay"></a>**Event replay** — Kemampuan Angular SSR Hydration merekam klik pengguna sebelum JavaScript selesai dimuat lalu memutarnya kembali setelah hydration selesai.

- Lihat juga: [Hydration](#hydration), [Incremental hydration](#incremental-hydration)

<a id="execution-context"></a>**Execution context** — Lingkungan eksekusi yang dibuat JavaScript saat program atau fungsi dijalankan, mencakup Creation Phase (registrasi scope, hoisting, TDZ) dan Execution Phase, lengkap dengan tautan lexical scope pembungkusnya.

- Lihat juga: [Closure](#closure), [Lexical scope](#lexical-scope), [TDZ](#tdz)

<a id="exhaustiveness-checking"></a>**Exhaustiveness checking** — Teknik TypeScript memakai tipe `never` untuk menjamin seluruh cabang pada Discriminated Union telah ditangani pada saat compile.

- Lihat juga: [Discriminated union](#discriminated-union)

<a id="exponential-backoff"></a>**Exponential backoff & Jitter** — Strategi menyambung ulang koneksi (SSE/WebSocket) dengan jeda yang berlipat ganda (`baseMs * 2^attempt`) hingga batas `maxMs`, ditambah variasi acak (**jitter**) agar ribuan klien tidak membanjiri server secara bersamaan.

- Lihat juga: [Thundering herd](#thundering-herd), [Page Visibility API](#page-visibility-api)

---

<a id="f"></a>

## F

<a id="facade-pattern"></a>**Facade pattern** — Pola desain yang menyembunyikan kerumitan interaksi multi-store dan multi-API di balik satu hook atau service bersih bagi komponen UI.

<a id="fake-timers"></a>**Fake timer** — Fitur pengendalian waktu virtual dalam pengujian (`vi.useFakeTimers()`) untuk mengganti `setTimeout`, `setInterval`, `Date`, dan `Temporal` sehingga debounce maupun jadwal berjalan instan dan deterministik.

- Lihat juga: [Debounce](#debounce), [Vitest](#vitest)

<a id="fiber"></a>**Fiber (React Fiber)** — Arsitektur internal mesin rekonsiliasi React yang memecah proses render menjadi unit kerja yang dapat dijeda, dibatalkan, dan diprioritaskan.

- Lihat juga: [Concurrency](#concurrency), [Reconciliation](#reconciliation)

<a id="file-based-routing"></a>**File-based routing** — Pendekatan routing yang memetakan struktur folder dan berkas (`app/products/[slug]/page.tsx`) langsung menjadi URL aplikasi tanpa konfigurasi tabel route terpisah.

- Lihat juga: [App Router](#app-router)

<a id="flexbox"></a>**Flexbox** (`display: flex`) — Sistem tata letak CSS satu dimensi untuk mendistribusikan item sepanjang sumbu utama (`row` atau `column`) beserta kontrol penyusutan, peregangan, `gap`, serta penataan `min-width: 0` untuk pemotongan teks elipsis.

- Lihat juga: [CSS Grid](#css-grid), [Box model](#box-model)

<a id="focus-trap"></a>**Focus trap** — Mekanisme aksesibilitas yang menahan fokus keyboard `Tab` tetap berputar di dalam modal dialog yang terbuka sampai dialog ditutup.

- Lihat juga: [ARIA](#aria), [WCAG](#wcag)

<a id="form-actions"></a>**Form Actions** — Fitur React 19 yang memungkinkan fungsi sinkron atau asinkron dipasang langsung ke prop `action` pada `<form>` bersama hook `useActionState` dan `useFormStatus` untuk melacak status pending dan hasil mutasi secara otomatis.

- Di tiga framework: React (`<form action>`, `useActionState`, `useFormStatus`), Next.js (Server Actions di `<form action>`), Angular (event `(ngSubmit)` dengan `FormGroup` atau Signal Forms).
- Lihat juga: [Server Actions](#server-actions), [Idempotency key](#idempotency-key)

<a id="fsd"></a>**FSD** (Feature-Sliced Design) — Metodologi arsitektur folder frontend berlapis (`app → pages → widgets → features → entities → shared`) dengan arah ketergantungan searah yang dapat diawasi linter.

<a id="fsm"></a>**FSM** (Finite State Machine) — Model komputasi ketika UI hanya berada pada satu status eksplisit pada satu waktu untuk mencegah kombinasi status mustahil.

- Lihat juga: [Discriminated union](#discriminated-union)

---

<a id="g"></a>

## G

<a id="generics"></a>**Generics** — Parameter tipe pada fungsi, interface, atau class yang mengikat hubungan antara input dan output secara akurat menggunakan placeholder serta constraint `extends` dan `keyof`.

- Lihat juga: [Mapped type](#mapped-type), [Utility type](#utility-types)

<a id="gitattributes"></a>**Gitattributes** (`.gitattributes`) — Berkas konfigurasi repository Git untuk menstandarkan akhir baris teks (`* text=auto eol=lf` dan `*.ps1 text eol=crlf` di Windows) serta menandai berkas biner terlepas dari pengaturan lokal `core.autocrlf`.

- Lihat juga: [Gitignore](#gitignore)

<a id="gitignore"></a>**Gitignore** (`.gitignore`) — Daftar pola berkas dan direktori yang tidak dilacak Git (`node_modules/`, `dist/`, `.next/`, `.env`, `.env.local`), dengan aturan negasi eksplisit `!.env.example` agar template konfigurasi tetap dibagikan.

- Lihat juga: [Gitattributes](#gitattributes)

<a id="git-rebase"></a>**Git rebase** — Perintah Git yang memindahkan pangkal commit branch lokal ke ujung terbaru branch target agar riwayat PR bersih linear; dilarang dijalankan pada branch bersama yang sudah dipakai rekan tim.

- Lihat juga: [Conventional Commits](#conventional-commits)

---

<a id="h"></a>

## H

<a id="happy-dom"></a>**Happy DOM** — Implementasi lingkungan browser DOM dan Web API ringan yang dijalankan di Node.js untuk mempercepat pengujian komponen dan DOM di test runner seperti Vitest.

- Lihat juga: [Vitest](#vitest), [Testing Library](#testing-library)

<a id="headless-ui"></a>**Headless UI** — Komponen yang menyediakan logika interaksi, state, dan aksesibilitas keyboard lengkap tanpa menyertakan gaya CSS visual bawaan (seperti Radix UI atau Angular CDK).

<a id="hmr"></a>**HMR** (Hot Module Replacement) — Memperbarui modul yang diedit langsung di browser selama development tanpa reload halaman penuh dan tanpa menghilangkan seluruh state UI.

<a id="hot-observable"></a>**Hot observable** — Observable yang memancarkan event secara independen dari subscriber dan membagikannya ke banyak pendengar (misalnya `Subject` atau `fromEvent`).

- Lihat juga: [Cold observable](#cold-observable)

<a id="http-2"></a>**HTTP/2** — Versi protokol HTTP di atas satu koneksi TCP yang mendukung multiplexing request/respons secara bersamaan untuk mengurangi head-of-line blocking pada level aplikasi.

- Lihat juga: [HTTP/3](#http-3), [QUIC](#quic)

<a id="http-3"></a>**HTTP/3** — Evolusi standar HTTP yang berjalan di atas protokol transpor QUIC (berbasis UDP), menghilangkan head-of-line blocking di lapisan TCP serta mempercepat handshake TLS pada jaringan mobile.

- Lihat juga: [HTTP/2](#http-2), [QUIC](#quic)

<a id="httponly-cookie"></a>**HttpOnly cookie** — Cookie yang ditandai tidak dapat dibaca oleh `document.cookie` dari JavaScript browser, melindunginya dari pencurian melalui serangan XSS.

- Lihat juga: [BFF](#bff), [XSS](#xss)

<a id="hydration"></a>**Hydration** — Proses ketika JavaScript di browser menempelkan event listener dan state reaktif ke HTML statis yang sebelumnya sudah di-render oleh server (SSR).

- Lihat juga: [SSR](#ssr), [Hydration mismatch](#hydration-mismatch), [Non-destructive hydration](#non-destructive-hydration)

<a id="hydration-mismatch"></a>**Hydration mismatch** — Error saat struktur DOM HTML hasil render server berbeda dari DOM yang dihasilkan eksekusi awal di client (misalnya memakai waktu lokal browser atau `Math.random()` langsung saat render).

- Lihat juga: [Hydration](#hydration)

---

<a id="i"></a>

## I

<a id="i18n"></a>**i18n** (Internationalization) — Perancangan aplikasi agar teks, format tanggal, mata uang, zona waktu, pluralisasi, dan arah tata letak (`LTR`/`RTL`) dapat beradaptasi ke berbagai bahasa dan wilayah tanpa mengubah logika inti aplikasi.

- Lihat juga: [IndexedDB](#indexeddb)

<a id="idempotency-key"></a>**Idempotency key** — Token unik (umumnya UUID) pada request mutasi seperti checkout atau transaksi perbankan agar server menjamin eksekusi hanya terjadi satu kali meski request terkirim ulang.

<a id="immutability"></a>**Immutability** — Prinsip tidak mengubah object atau array secara langsung di memori, melainkan membuat salinan baru agar perbandingan referensi `O(1)` berjalan akurat.

- Lihat juga: [Referential equality](#referential-equality), [Structural sharing](#structural-sharing)

<a id="incremental-hydration"></a>**Incremental hydration** — Fitur `@defer (hydrate on ...)` di Angular modern yang menunda pengunduhan dan hydration JavaScript komponen non-kritis hingga terlihat atau disentuh pengguna.

- Lihat juga: [Hydration](#hydration), [Event replay](#event-replay)

<a id="indexeddb"></a>**IndexedDB** — Database NoSQL asinkron berkapasitas besar bawaan browser untuk menyimpan data terstruktur dan antrean operasi dalam aplikasi offline-first.

<a id="injection-token"></a>**InjectionToken** — Kunci DI bertipe aman di Angular untuk menyuntikkan nilai konfigurasi, abstraksi interface, atau objek non-class.

- Lihat juga: [Dependency injection](#dependency-injection)

<a id="inp"></a>**INP** (Interaction to Next Paint) — Metrik Core Web Vitals yang mengukur responsivitas UI dari saat pengguna mengklik atau mengetik hingga frame visual berikutnya tergambar (target `<= 200ms`).

- Lihat juga: [LCP](#lcp), [CLS](#cls)

<a id="intersection-observer"></a>**IntersectionObserver** — Web API asinkron untuk mendeteksi kapan sebuah elemen memasuki atau meninggalkan viewport atau area scroll induk tanpa membebani main thread dengan listener `scroll`.

- Lihat juga: [ResizeObserver](#resize-observer), [MutationObserver](#mutation-observer)

<a id="ioc"></a>**IoC** (Inversion of Control) — Prinsip desain di mana kendali eksekusi diserahkan kepada framework atau komponen pemanggil melalui slot, callback, atau Dependency Injection.

<a id="isr"></a>**ISR** (Incremental Static Regeneration) — Pola rendering di mana halaman statis di-cache dan diperbarui ulang di latar belakang berdasarkan waktu maupun invalidasi tag on-demand.

- Lihat juga: [Cache Components](#cache-components), [SSR](#ssr)

---

<a id="l"></a>

## L

<a id="landmark-html"></a>**Landmark HTML** — Elemen struktural HTML5 (`<header>`, `<nav>`, `<main>`, `<section>`, `<aside>`, `<footer>`) yang menandai wilayah semantik halaman sehingga screen reader dapat melompat langsung antar-bagian (`<section>` baru menjadi region landmark bila memiliki nama aksesibel seperti `aria-labelledby` atau `aria-label`).

- Lihat juga: [Semantic HTML](#semantic-html), [Skip link](#skip-link), [WCAG](#wcag)

<a id="layout-reflow"></a>**Layout / Reflow** — Tahap browser rendering pipeline yang menghitung ulang geometri dan posisi elemen di layar; paling mahal bila terpicu berulang kali (layout thrashing).

- Lihat juga: [CRP](#crp), [Composite](#composite)

<a id="lcp"></a>**LCP** (Largest Contentful Paint) — Metrik Core Web Vitals yang mengukur waktu elemen konten terbesar di atas lipatan layar selesai ditampilkan (target `<= 2.5 detik`).

- Lihat juga: [INP](#inp), [CLS](#cls), [TTFB](#ttfb)

<a id="lexical-scope"></a>**Lexical scope** — Aturan penentuan jangkauan variabel berdasarkan posisi fisik penulisan fungsi di dalam source code, bukan tempat fungsi dipanggil saat runtime.

- Lihat juga: [Closure](#closure), [Execution context](#execution-context)

<a id="linked-signal"></a>**LinkedSignal** — Signal writable di Angular (`linkedSignal`) yang otomatis menghitung ulang nilainya saat source signal berubah, namun tetap dapat diubah secara manual oleh komponen.

- Lihat juga: [Signal](#signal)

---

<a id="m"></a>

## M

<a id="macrotask"></a>**Macrotask / Task queue** — Antrean tugas asinkron seperti `setTimeout`, `setInterval`, dan event I/O yang dijalankan satu per satu di setiap siklus Event Loop.

- Lihat juga: [Event loop](#event-loop), [Microtask queue](#microtask-queue)

<a id="mapped-type"></a>**Mapped type** — Teknik TypeScript membuat tipe objek baru dengan mengiterasi properti dari tipe sumber memakai `[K in keyof T]`, modifikator `readonly`/`?`, atau remapping kunci `as`.

- Lihat juga: [Generics](#generics), [Utility type](#utility-types)

<a id="margin-collapse"></a>**Margin collapse** — Perilaku alur blok normal CSS ketika dua margin vertikal bertemu dan bergabung menjadi satu nilai jarak (mengambil nilai maksimum jika sama-sama positif), namun tidak terjadi di dalam Flex, Grid, atau `flow-root`.

- Lihat juga: [Box model](#box-model), [Flexbox](#flexbox), [CSS Grid](#css-grid)

<a id="memoization"></a>**Memoization** — Teknik menyimpan hasil kalkulasi mahal atau hasil render komponen agar tidak dihitung ulang selama input atau dependensinya tidak berubah.

- Lihat juga: [React Compiler](#react-compiler)

<a id="micro-frontends"></a>**Micro-Frontends (MFE)** — Gaya arsitektur memecah satu aplikasi web menjadi sub-aplikasi independen yang dikelola dan di-deploy secara otonom oleh tim berbeda.

- Lihat juga: [Module Federation](#module-federation), [Next.js Multi-Zones](#nextjs-multi-zones), [Strangler Fig](#strangler-fig)

<a id="microtask-queue"></a>**Microtask queue** — Antrean prioritas tinggi (`Promise.then`, `await`, `queueMicrotask`) yang dikuras sampai habis setiap kali Call Stack kosong sebelum Render Frame berjalan.

- Lihat juga: [Event loop](#event-loop), [Macrotask](#macrotask)

<a id="module-federation"></a>**Module Federation / Native Federation** — Teknik memuat modul terkompilasi dari aplikasi remote secara dinamis saat runtime (`remoteEntry.js` pada Module Federation, atau `remoteEntry.json` berbasis Import Maps pada Native Federation) sambil berbagi dependency singleton.

- Lihat juga: [Micro-Frontends](#micro-frontends)

<a id="monorepo"></a>**Monorepo** — Strategi menyimpan banyak paket bersama (misalnya `@antrerapi/ui` dan `@antrerapi/contracts`) serta aplikasi dalam satu repository Git menggunakan pnpm workspaces dan Turborepo.

- Lihat juga: [FSD](#fsd), [Design tokens](#design-tokens)

<a id="msw"></a>**MSW** (Mock Service Worker) — Library pengujian yang mencegat request HTTP pada level jaringan (Service Worker di browser atau interceptor Node.js) agar kode aplikasi diuji dengan alur nyata.

<a id="mutation-observer"></a>**MutationObserver** — Web API asinkron untuk mengamati perubahan anak node, atribut, atau konten teks DOM di luar kendali komponen secara terarah tanpa polling.

- Lihat juga: [IntersectionObserver](#intersection-observer), [ResizeObserver](#resize-observer)

---

<a id="n"></a>

## N

<a id="nextjs-multi-zones"></a>**Next.js Multi-Zones** — Pendekatan micro-frontends resmi Next.js yang menggabungkan beberapa aplikasi Next.js terpisah di bawah satu domain menggunakan konfigurasi `rewrites` dan `assetPrefix`.

- Lihat juga: [Micro-Frontends](#micro-frontends)

<a id="ngrx-signalstore"></a>**NgRx SignalStore** — Library manajemen state modern Angular (`@ngrx/signals`) berbasis Signals yang komposisional (`withState`, `withComputed`, `withMethods`) tanpa boilerplate Action dan Reducer klasik.

- Lihat juga: [Signal](#signal), [Zustand](#zustand)

<a id="ngzone"></a>**NgZone / Zone.js** — Library monkey-patching API asinkron browser yang dipakai Angular klasik untuk memicu change detection global secara otomatis; ditinggalkan pada aplikasi modern berbasis Zoneless.

- Lihat juga: [Change detection](#change-detection), [Zoneless](#zoneless)

<a id="non-destructive-hydration"></a>**Non-destructive hydration** — Kemampuan framework menghubungkan JavaScript client ke DOM SSR yang sudah ada tanpa menghapus lalu menggambar ulang elemen DOM dari nol.

- Lihat juga: [Hydration](#hydration)

---

<a id="o"></a>

## O

<a id="oauth-2"></a>**OAuth 2.0** — Kerangka standar otorisasi terdelegasi menggunakan Authorization Code Flow dengan [PKCE](#pkce) (`S256`) dan validasi parameter `state` agar aplikasi web memperoleh token akses secara aman tanpa menyimpan kredensial sandi pengguna.

- Lihat juga: [PKCE](#pkce), [BFF](#bff)

<a id="openapi"></a>**OpenAPI** — Spesifikasi kontrak API HTTP berbasis JSON atau YAML netral bahasa (v3.0/v3.1) untuk mendeskripsikan endpoint, skema request, serta struktur respons sehingga tipe TypeScript dapat dihasilkan otomatis pada saat build.

- Lihat juga: [ACL](#acl), [Problem Details (RFC 9457)](#problem-details)

<a id="openfeature"></a>**OpenFeature** — Spesifikasi standar terbuka vendor-agnostic untuk feature flag API sehingga kode aplikasi frontend dapat mengganti penyedia flag (JSON lokal, LaunchDarkly, Unleash, Flagd) tanpa mengubah logika bisnis.

<a id="opentelemetry"></a>**OpenTelemetry (OTel)** — Standar terbuka observabilitas untuk mengumpulkan trace, metric, dan log lintas browser dan backend melalui header propagasi `traceparent`.

<a id="optimistic-update"></a>**Optimistic update** — Memperbarui UI seketika saat pengguna melakukan aksi sebelum respons server kembali, disertai mekanisme rollback otomatis bila server menolak.

- Di tiga framework: React: `useOptimistic` atau opsi `onMutate` di TanStack Query; Next.js: `useOptimistic` bersama Server Actions; Angular: pembaruan signal sementara di SignalStore dengan rollback pada error `HttpClient`.

<a id="oxc"></a>**Oxc** (Oxidation Compiler) — Sekumpulan tooling parser, transpiler, linter, dan minifier JavaScript/TypeScript berbahasa Rust yang dipadukan bersama Rolldown pada bundler modern Vite 8.

- Lihat juga: [Rolldown](#rolldown), [Vite](#vite)

---

<a id="p"></a>

## P

<a id="page-object-model"></a>**Page Object Model (POM)** — Pola desain pengujian E2E yang merangkum locator aksesibel dan aksi pengguna suatu halaman ke dalam class khusus agar skenario test terpisah dari detail markup DOM.

- Lihat juga: [Playwright](#playwright), [Web-first assertions](#web-first-assertions)

<a id="page-visibility-api"></a>**Page Visibility API** — Web API (`document.visibilityState` dan event `visibilitychange`) untuk mendeteksi kapan tab browser disembunyikan atau kembali terlihat sehingga aplikasi dapat menjeda stream SSE/WebSocket atau polling di latar belakang.

- Lihat juga: [Exponential backoff & Jitter](#exponential-backoff)

<a id="ppr"></a>**Partial Prerendering (PPR)** — Strategi rendering Next.js yang menggabungkan shell HTML statis cepat dari CDN dengan bagian dinamis yang dialirkan melalui `<Suspense>` dalam satu HTTP response.

- Lihat juga: [Streaming SSR / Suspense](#streaming-ssr), [Cache Components](#cache-components)

<a id="phantom-dependency"></a>**Phantom dependency** — Mengimpor paket yang tidak tertulis di `package.json` proyek sendiri karena kebetulan ter-hoist di `node_modules` oleh manajer paket lama (dicegah secara default oleh pnpm).

<a id="pkce"></a>**PKCE** (Proof Key for Code Exchange) — Ekstensi keamanan wajib pada OAuth 2.0 Authorization Code Flow untuk mencegah pencurian kode otorisasi oleh klien publik seperti SPA browser.

- Lihat juga: [BFF](#bff)

<a id="playwright"></a>**Playwright** — Framework end-to-end testing lintas browser (Chromium, Firefox, WebKit) dengan auto-waiting bawaan, eksekusi paralel, network mocking deterministik, serta visual snapshot.

<a id="prefers-reduced-motion"></a>**prefers-reduced-motion** — Media query aksesibilitas (`@media (prefers-reduced-motion: reduce)`) untuk mematikan atau menenangkan animasi CSS/JavaScript saat pengguna menyalakan opsi kurangi gerak pada sistem operasi karena sensitivitas vestibular.

- Lihat juga: [Composite](#composite), [WCAG](#wcag)

<a id="preflight-request"></a>**Preflight request** — Request HTTP `OPTIONS` otomatis yang dikirim browser sebelum request lintas origin non-sederhana untuk memeriksa izin method dan header via kebijakan CORS server.

- Lihat juga: [CORS](#cors), [SOP](#sop)

<a id="problem-details"></a>**Problem Details (RFC 9457)** — Format JSON standar IETF (`application/problem+json`) untuk payload error HTTP yang konsisten berisi `type`, `title`, `status`, `detail`, `instance`, serta field ekstensi seperti daftar kesalahan validasi `errors`.

- Lihat juga: [OpenAPI](#openapi), [ACL](#acl)

<a id="promise-combinator"></a>**Promise combinator** — Sekelompok metode statis `Promise` (`Promise.all`, `Promise.allSettled`, `Promise.race`, `Promise.any`) untuk menyatukan dan mengendalikan kontrak penyelesaian banyak operasi asinkron sekaligus.

- Lihat juga: [AbortController / AbortSignal](#abort-controller), [Event loop](#event-loop)

<a id="prototype-chain"></a>**Prototype chain** — Rantai tautan internal `[[Prototype]]` tempat mesin JavaScript mencari properti atau method naik secara berjenjang hingga `Object.prototype` dan `null`.

- Lihat juga: [WeakMap](#weakmap)

<a id="proxy-nextjs"></a>**Proxy (Next.js `proxy.ts`)** — Konvensi baru sejak Next.js 16 (menggantikan `middleware.ts`) yang mencegat request sebelum routing atau rendering untuk redirect optimistik, rewrite, dan injeksi header seperti CSP nonce tanpa menaruh logika caching di dalamnya.

- Lihat juga: [App Router](#app-router), [Data Access Layer](#data-access-layer)

<a id="pure-function"></a>**Pure function** — Fungsi deterministik tanpa efek samping; input yang sama selalu menghasilkan output yang sama.

<a id="pwa"></a>**PWA** (Progressive Web App) — Aplikasi web yang memanfaatkan Web App Manifest dan Service Worker agar dapat di-install seperti aplikasi native serta tetap berfungsi andal saat jaringan tidak stabil atau offline.

- Lihat juga: [Service Worker](#service-worker), [Workbox](#workbox), [IndexedDB](#indexeddb)

---

<a id="q"></a>

## Q

<a id="query-key-factory"></a>**Query key factory** — Objek helper terpusat yang membangkitkan tuple kunci cache hierarkis (`['antrerapi', 'tenant', slug, 'bookings', { page }]`) sehingga invalidation dan pembersihan cache per tenant di TanStack Query berjalan konsisten dan bebas typo.

- Di tiga framework: React (`bookingKeys` pada TanStack Query 5), Next.js (`cacheTag` atau TanStack Query key factory pada Client island), Angular (parameter kunci reaktif pada `httpResource()` atau TanStack Query Angular).
- Lihat juga: [TanStack Query](#tanstack-query), [ACL](#acl)

<a id="quic"></a>**QUIC** — Protokol transpor modern berbasis UDP dengan enkripsi TLS 1.3 terintegrasi yang menjadi fondasi HTTP/3 untuk menurunkan latensi koneksi dan menangani pergantian jaringan mobile lebih cepat dibanding TCP klasik.

- Lihat juga: [HTTP/3](#http-3), [HTTP/2](#http-2)

---

<a id="r"></a>

## R

<a id="race-condition"></a>**Race condition** — Bug ketika dua operasi asinkron berjalan paralel lalu respons yang lebih lambat tiba belakangan dan menimpa hasil operasi yang lebih baru.

- Lihat juga: [AbortController](#abort-controller), [RxJS flattening operators](#rxjs-flattening-operators)

<a id="rag"></a>**RAG** (Retrieval-Augmented Generation) — Pola arsitektur AI di mana jawaban model bahasa diperkaya oleh dokumen referensi internal yang diambil terlebih dahulu, lalu ditampilkan di UI beserta sitasi sumbernya untuk mencegah halusinasi.

<a id="rbac"></a>**RBAC** (Role-Based Access Control) — Kontrol hak akses berdasarkan peran statis pengguna (`OWNER`, `ADMIN`, `MAKER`, `CHECKER`).

- Lihat juga: [ABAC](#abac)

<a id="react-compiler"></a>**React Compiler** — Compiler build-time React yang otomatis melakukan memoization komponen dan hook sesuai Rules of React agar developer tidak perlu menulis `useMemo` dan `useCallback` manual secara berlebihan.

- Lihat juga: [Memoization](#memoization)

<a id="react-devtools-profiler"></a>**React DevTools Profiler** — Alat inspeksi resmi React untuk merekam flamegraph commit render, durasi tiap komponen, dan penyebab re-render sebelum melakukan optimasi performa.

- Lihat juga: [React Compiler](#react-compiler), [Core Web Vitals](#core-web-vitals)

<a id="readable-stream"></a>**ReadableStream** — Web Streams API standar browser untuk membaca aliran data biner/teks secara bertahap (misalnya token AI streaming) dengan dukungan pembatalan via `AbortController`.

- Lihat juga: [AbortController / AbortSignal](#abort-controller), [SSE](#sse)

<a id="reconciliation"></a>**Reconciliation** — Proses React membandingkan pohon elemen baru dengan pohon sebelumnya (Fiber) untuk menghitung perubahan DOM minimal.

- Lihat juga: [Fiber](#fiber)

<a id="referential-equality"></a>**Referential equality** — Membandingkan dua nilai atau objek dengan `===` atau `Object.is` berdasarkan kesamaan alamat referensi di memori, bukan isi properti terdalamnya.

- Lihat juga: [Immutability](#immutability)

<a id="relative-luminance"></a>**Relative luminance** — Ukuran matematis kecerahan terlinearisasi dari warna sRGB pada skala `0` (hitam mutlak) hingga `1` (putih mutlak) yang menjadi dasar rumus rasio kontras WCAG 2.2.

- Lihat juga: [WCAG](#wcag)

<a id="render-tree"></a>**Render tree** — Pohon struktur gabungan DOM dan CSSOM berisi node visual yang benar-benar tampil di layar (mengecualikan node `display: none` atau `<head>`) sebelum tahap Layout dan Paint berjalan.

- Lihat juga: [CRP](#crp), [Layout / Reflow](#layout-reflow)

<a id="resize-observer"></a>**ResizeObserver** — Web API asinkron untuk memantau perubahan dimensi kotak elemen spesifik secara akurat (misalnya menata ulang Canvas grafik ketika sidebar berubah lebar) tanpa memantau `window.resize`.

- Lihat juga: [IntersectionObserver](#intersection-observer), [MutationObserver](#mutation-observer)

<a id="rolldown"></a>**Rolldown** — Bundler JavaScript/TypeScript modern berbahasa Rust (bagian dari ekosistem VoidZero/Oxc) yang menggerakkan bundling production maupun pre-bundling pada Vite 8 menggantikan peran Rollup dan esbuild.

- Lihat juga: [Vite](#vite), [esbuild](#esbuild)

<a id="route-handler"></a>**Route Handler** — Endpoint HTTP kustom dalam App Router Next.js (`route.ts`) yang menangani method Web Standard (`GET`, `POST`, dst.) untuk webhook, BFF proxy, maupun streaming SSE.

- Lihat juga: [App Router](#app-router), [BFF](#bff)

<a id="roving-tabindex"></a>**Roving tabindex** — Pola navigasi keyboard WCAG 2.2 AA untuk kelompok kontrol (`radiogroup`, `toolbar`, `tablist`) yang menjaga hanya satu item aktif ber-`tabIndex={0}` sementara item lain ber-`tabIndex={-1}`, lalu memindahkan fokus memakai tombol panah, `Home`, dan `End`.

- Di tiga framework: React (`tabIndex` dinamis + `useRef` array atau komponen primitif Radix UI), Next.js (di Client Component interaktif), Angular (Angular CDK `FocusKeyManager` / `ActiveDescendantKeyManager`).
- Lihat juga: [Tabindex](#tabindex), [WCAG](#wcag), [Focus trap](#focus-trap)

<a id="rsc"></a>**RSC** (React Server Components) — Arsitektur komponen React yang dieksekusi hanya di server dan mengirimkan representasi pohon UI ter-serialisasi tanpa mengirimkan kode JavaScript komponen tersebut ke browser.

- Lihat juga: [Server Component](#server-component), [Client component](#client-component), [App Router](#app-router)

<a id="rules-of-react"></a>**Rules of React** — Kumpulan aturan kemurnian React (komponen dan hook harus idempotent saat render, tidak memutasi props/state, tidak membaca/menulis `ref.current` saat render, dan hanya memanggil hook di top-level) yang menjadi prasyarat agar React Compiler dapat melakukan auto-memoization dengan aman.

- Lihat juga: [React Compiler](#react-compiler), [Immutability](#immutability)

<a id="rum"></a>**RUM** (Real User Monitoring) — Pengukuran performa dan error nyata langsung dari browser pengguna (seperti `LCP`, `INP`, dan `CLS`) untuk memantau SLO aplikasi di production.

- Lihat juga: [LCP](#lcp), [INP](#inp), [CLS](#cls)

<a id="runtime-config"></a>**Runtime Config** — Pola penyuntikan konfigurasi environment (seperti URL API dan mode tenant) saat container atau server dijalankan (misalnya melalui `/env.js` yang mengisi `window.__ENV__`), bukan saat build-time, agar satu artefak image Docker yang sama dapat dipromosikan dari staging ke production.

- Lihat juga: [Cache-Control](#cache-control)

<a id="rxjs-flattening-operators"></a>**RxJS flattening operators** — Operator (`switchMap`, `exhaustMap`, `concatMap`, `mergeMap`) yang meratakan Observable di dalam Observable dengan strategi pembatalan atau antrean spesifik untuk mencegah race condition dan double-submit.

- Lihat juga: [Race condition](#race-condition)

---

<a id="s"></a>

## S

<a id="sop"></a>**Same-Origin Policy (SOP)** — Kebijakan keamanan dasar browser yang membatasi akses dokumen atau script antar-origin (kombinasi scheme, host, dan port) berbeda.

- Lihat juga: [CORS](#cors)

<a id="samesite-cookie"></a>**SameSite cookie** — Atribut cookie (`Strict`, `Lax`, atau `None; Secure`) yang mengatur apakah browser melampirkan cookie sesi pada permintaan lintas situs guna meredam serangan [CSRF](#csrf).

- Lihat juga: [CSRF](#csrf), [HttpOnly cookie](#httponly-cookie)

<a id="satisfies-operator"></a>**Satisfies operator** (`satisfies`) — Operator TypeScript yang memvalidasi kesesuaian nilai objek terhadap suatu kontrak tipe tanpa melebarkan atau menghapus tipe literal kunci serta nilai aslinya.

- Lihat juga: [Structural typing](#structural-typing), [Type narrowing](#type-narrowing)

<a id="sbom"></a>**SBOM** (Software Bill of Materials) — Daftar inventaris terstruktur (misalnya format CycloneDX atau SPDX) berisi seluruh paket, versi, lisensi, dan `purl` dependensi langsung maupun transitif dalam sebuah rilis untuk mempercepat audit kerentanan dan kepatuhan lisensi.

<a id="semantic-html"></a>**Semantic HTML** — Praktik memilih tag HTML berdasarkan makna serta peran aksesibilitasnya (`<button>`, `<a href>`, `<fieldset>`, `<label>`) alih-alih menyalahgunakan `<div>` atau `<span>` generik untuk kontrol interaktif.

- Lihat juga: [Landmark HTML](#landmark-html), [WCAG](#wcag)

<a id="server-actions"></a>**Server Actions** — Fitur React 19 (`"use server"`) yang dipakai luas di Next.js App Router untuk mengeksekusi mutasi server dari form atau event client. Karena diekspos sebagai HTTP POST endpoint publik, setiap Server Action wajib memvalidasi ulang sesi, otorisasi, dan skema input di server.

- Lihat juga: [Data Access Layer](#data-access-layer), [RSC](#rsc)

<a id="server-component"></a>**Server Component** — Komponen default di Next.js App Router yang berjalan di server, dapat memanggil API internal atau database melalui Data Access Layer, dan tidak menambah ukuran JavaScript di browser.

- Lihat juga: [Client component](#client-component), [RSC](#rsc), [Data Access Layer](#data-access-layer)

<a id="sse"></a>**Server-Sent Events (SSE)** — Protokol streaming searah berbasis HTTP (`text/event-stream`) dari server ke browser dengan reconnect bawaan melalui `EventSource` atau pembacaan stream `fetch`.

- Lihat juga: [WebSocket](#websocket), [Backpressure](#backpressure)

<a id="service-worker"></a>**Service Worker** — Script latar belakang browser (berjalan di thread terpisah dari UI) yang mengintersep request jaringan untuk caching PWA dan dukungan offline-first.

<a id="shallow-copy"></a>**Shallow copy** — Salinan satu tingkat properti terluar objek atau array (misalnya via spread `{ ...obj }`), di mana properti objek bersarang di dalamnya tetap berbagi referensi pointer dengan objek sumber.

- Lihat juga: [Immutability](#immutability), [Structural sharing](#structural-sharing)

<a id="signal"></a>**Signal** — Primitif reaktif di Angular yang menyimpan nilai dan melacak konsumennya (`computed`, `effect`, template) secara otomatis saat nilai dibaca.

- Lihat juga: [Signal input](#signal-input), [LinkedSignal](#linked-signal), [Change detection](#change-detection)

<a id="signal-input"></a>**Signal input** — API input komponen Angular modern (`input()`, `input.required()`, dan `model()`) berbasis Signal yang menggantikan dekorator `@Input()` klasik dengan dukungan reaktivitas halus dan type checking ketat.

- Lihat juga: [Signal](#signal)

<a id="single-flight-queue"></a><a id="single-flight-refresh"></a>**Single-flight queue (Single-Flight Refresh)** — Pola memastikan hanya satu panggilan refresh token (atau fetch identik) yang berjalan pada satu waktu sementara pemanggil paralel lain yang gagal `401 Unauthorized` menunggu Promise hasil yang sama.

- Lihat juga: [PKCE](#pkce), [BFF](#bff)

<a id="site-isolation"></a>**Site isolation** — Arsitektur keamanan browser modern yang memisahkan eksekusi memori dan proses per origin (situs) ke proses OS terpisah untuk memblokir kebocoran data lintas situs akibat eksploitasi script atau side-channel.

- Lihat juga: [SOP](#sop), [CRP](#crp)

<a id="skip-link"></a>**Skip link** — Tautan tersembunyi secara visual di awal `<body>` yang tampil saat menerima fokus keyboard (`Tab`) agar pengguna tanpa mouse dapat melompat langsung melewati blok navigasi menuju `<main>`.

- Lihat juga: [Landmark HTML](#landmark-html), [Tabindex](#tabindex)

<a id="source-map"></a>**Source map** (`.js.map`) — Berkas pemetaan dari kode JavaScript produksi yang ter-minify kembali ke baris dan berkas TypeScript aslinya; pada production dipakai mode `hidden` agar stack trace terbaca oleh Sentry tanpa mengekspos source code ke browser publik.

- Lihat juga: [Error boundary](#error-boundary)

<a id="specificity"></a>**Specificity** — Bobot tiga komponen `(ID, class/atribut/pseudo-class, elemen/pseudo-element)` yang menentukan pemenang aturan CSS ketika deklarasi berada pada asal dan `@layer` yang sama; `:where()` selalu berbobot nol.

- Lihat juga: [Cascade layers](#cascade-layers), [Design tokens](#design-tokens)

<a id="ssg"></a>**SSG** (Static Site Generation) — Strategi me-render halaman menjadi berkas HTML statis sekali pada waktu build agar dapat langsung disajikan oleh CDN dengan latensi TTFB minimal.

- Lihat juga: [SSR](#ssr), [ISR](#isr), [CSR](#csr)

<a id="ssr"></a>**SSR** (Server-Side Rendering) — Me-render komponen UI di server menjadi HTML lengkap sebelum dikirim ke browser untuk mempercepat LCP awal dan meningkatkan SEO.

- Di tiga framework: React (Vite): tidak aktif default (CSR murni); Next.js: aktif default di App Router (`RSC` + HTML streaming); Angular: didukung lewat `@angular/ssr` (Hybrid Rendering dengan Server/Prerender/Client per route).
- Lihat juga: [CSR](#csr), [Hydration](#hydration), [Streaming SSR / Suspense](#streaming-ssr)

<a id="stacking-context"></a>**Stacking context** — Konteks pengurutan lapis 3D elemen HTML di sepanjang sumbu-Z tempat nilai `z-index` dievaluasi; dipicu tidak hanya oleh `position + z-index`, melainkan juga `position: fixed/sticky`, `opacity < 1`, `transform`, `filter`, dan `isolation: isolate`.

- Lihat juga: [CRP](#crp), [Composite](#composite)

<a id="stale-closure"></a>**Stale closure** — Bug ketika fungsi callback menangkap variabel state dari siklus render lama sehingga membaca nilai usang saat dieksekusi belakangan.

- Lihat juga: [Closure](#closure)

<a id="staletime-gctime"></a>**`staleTime` & `gcTime`** — Dua konfigurasi cache utama TanStack Query 5: `staleTime` menentukan durasi data dianggap segar tanpa background refetch, sedangkan `gcTime` menentukan berapa lama cache yang tidak lagi dipakai oleh komponen tetap disimpan di memori sebelum dibersihkan.

- Lihat juga: [TanStack Query](#tanstack-query), [Query key factory](#query-key-factory)

<a id="standalone-component"></a>**Standalone component** — Arsitektur komponen Angular modern (aktif secara default sejak v19+) yang mendeklarasikan dependensi template-nya langsung pada properti `imports` tanpa membutuhkan `NgModule`.

<a id="strangler-fig"></a>**Strangler Fig pattern** — Strategi migrasi aplikasi web legacy secara bertahap rute demi rute di balik reverse proxy (seperti `proxy.ts`, Next.js `rewrites`, atau Nginx) tanpa menghentikan operasional sistem.

- Lihat juga: [Micro-Frontends](#micro-frontends)

<a id="strategy-pattern"></a>**Strategy pattern** — Pola desain yang memetakan variasi aturan bisnis (seperti tier diskon atau metode pembayaran) ke fungsi/implementasi terpisah yang bertipe seragam tanpa rangkaian `if/else` panjang.

- Lihat juga: [Facade pattern](#facade-pattern)

<a id="streaming-ssr"></a>**Streaming SSR / Suspense** — Teknik mengirim HTML halaman dari server secara bertahap (chunked HTTP transfer) menggunakan `<Suspense>` agar kerangka UI tampil instan sementara bagian data lambat menyusul.

- Lihat juga: [SSR](#ssr), [PPR](#ppr)

<a id="structural-sharing"></a>**Structural sharing** — Teknik menyalin struktur data immutable sehingga cabang objek yang tidak berubah tetap memakai referensi memori lama.

- Lihat juga: [Immutability](#immutability), [Referential equality](#referential-equality)

<a id="structural-typing"></a>**Structural typing** — Sistem pemeriksaan tipe pada TypeScript yang menentukan kecocokan dua tipe berdasarkan struktur bentuk propertinya, bukan dari nama deklarasi class atau interface.

- Lihat juga: [Branded type](#branded-type)

<a id="subgrid"></a>**Subgrid** — Nilai `grid-template-rows: subgrid` atau `grid-template-columns: subgrid` agar item grid bersarang mewarisi garis lintasan grid induknya sehingga judul maupun footer beberapa kartu sejajar lurus.

- Lihat juga: [CSS Grid](#css-grid)

---

<a id="t"></a>

## T

<a id="tabindex"></a>**Tabindex** — Atribut HTML pengatur keikutsertaan elemen pada navigasi keyboard `Tab` (`0` = urutan alami, `-1` = dapat difokuskan via `el.focus()`, angka positif = anti-pattern perusak urutan).

- Lihat juga: [Skip link](#skip-link), [Focus trap](#focus-trap)

<a id="tailwind-css"></a>**Tailwind CSS** — Framework CSS utility-first; sejak versi 4 berbasis CSS-first (`@import "tailwindcss";` dan `@theme`) yang menghasilkan CSS statis tanpa runtime overhead.

- Lihat juga: [Class Variance Authority (`cva`)](#cva), [CSS-in-JS](#css-in-js)

<a id="tanstack-query"></a>**TanStack Query** — Library manajemen server state deklaratif untuk caching, deduplikasi request, background refetch, dan optimistic rollback pada aplikasi SPA maupun hybrid.

<a id="tdz"></a>**TDZ** (Temporal Dead Zone) — Rentang waktu eksekusi sejak blok/scope dimasuki hingga baris deklarasi `let`, `const`, atau `class` dijalankan; mengakses variabel di zona ini melempar `ReferenceError`.

- Lihat juga: [Execution context](#execution-context), [Closure](#closure)

<a id="testing-library"></a>**Testing Library** — Sekumpulan utilitas pengujian UI (`@testing-library/dom`, React/Angular) yang mencari elemen lewat peran ARIA, label form, dan teks yang dilihat pengguna alih-alih selector class CSS internal.

- Lihat juga: [Happy DOM](#happy-dom), [Testing Trophy](#testing-trophy), [ARIA](#aria)

<a id="testing-trophy"></a>**Testing Trophy** — Filosofi piramida pengujian frontend berpusat pada integration test komponen dan DOM, ditopang analisis statis (TypeScript/linter), unit test logika murni, dan end-to-end test terfokus.

- Lihat juga: [Vitest](#vitest), [Testing Library](#testing-library), [Playwright](#playwright)

<a id="throttle"></a>**Throttle** — Membatasi eksekusi fungsi agar terpanggil maksimal satu kali dalam setiap interval waktu tetap (seperti event scroll atau resize), berbeda dari Debounce yang menunggu jeda berhenti.

- Lihat juga: [Debounce](#debounce)

<a id="thundering-herd"></a>**Thundering herd** — Lonjakan beban serentak ke server ketika ribuan klien terputus bersama-sama lalu mencoba menyambung ulang pada detik yang persis sama karena tidak memakai exponential backoff dan jitter.

- Lihat juga: [Exponential backoff & Jitter](#exponential-backoff)

<a id="traceparent"></a>**Traceparent** — Header standar W3C Trace Context (`00-<traceId>-<spanId>-01`) yang disuntikkan ke request HTTP browser agar trace aksi pengguna terhubung langsung dengan span API backend di OpenTelemetry.

- Lihat juga: [RUM](#rum)

<a id="transfer-state"></a>**TransferState** — Mekanisme Angular SSR (`TransferState` / `withHttpTransferCacheOptions`) untuk menyematkan respons HTTP hasil render server ke dalam HTML agar browser tidak menembak API yang sama dua kali saat hydration.

- Lihat juga: [SSR](#ssr), [Hydration](#hydration)

<a id="tree-shaking"></a>**Tree-shaking** — Penghapusan ekspor kode yang tidak terpakai oleh bundler saat production build berdasarkan analisis statis ES Modules.

- Lihat juga: [ESM](#esm), [Code splitting](#code-splitting), [Barrel file](#barrel-file)

<a id="trusted-types"></a>**Trusted Types** — Kebijakan keamanan browser melalui header CSP (`require-trusted-types-for 'script'`) yang memblokir penyisipan string HTML mentah berbahaya ke DOM sink seperti `innerHTML`.

- Lihat juga: [CSP](#csp), [XSS](#xss), [DOMPurify](#dompurify), [DomSanitizer](#dom-sanitizer)

<a id="ttfb"></a>**TTFB** (Time to First Byte) — Waktu antara browser mengirim permintaan HTTP hingga menerima byte pertama respons HTML atau API dari server maupun CDN.

- Lihat juga: [LCP](#lcp)

<a id="type-narrowing"></a>**Type narrowing** — Proses mempersempit union atau tipe umum (`unknown`) menjadi tipe lebih spesifik melalui pengecekan runtime (`typeof`, `in`, `instanceof`, atau type predicate).

- Lihat juga: [Type predicate](#type-predicate), [Unknown type](#unknown-type)

<a id="type-predicate"></a>**Type predicate** — Anotasi kembalian fungsi boolean khusus (`value is T`) yang membimbing compiler TypeScript menyempitkan tipe variabel ketika fungsi mengembalikan `true`.

- Lihat juga: [Type narrowing](#type-narrowing)

---

<a id="u"></a>

## U

<a id="unhandled-rejection"></a>**Unhandled rejection** — Event global browser (`window.addEventListener('unhandledrejection', ...)`) ketika sebuah `Promise` mengalami reject tanpa ditangani oleh `.catch()` maupun `try/catch` asinkron.

- Lihat juga: [Error boundary](#error-boundary), [Source map](#source-map)

<a id="unknown-type"></a>**Unknown type** (`unknown`) — Tipe puncak yang aman pada TypeScript untuk merepresentasikan nilai dari luar sistem yang bentuknya belum diketahui; wajib dipersempit dulu sebelum propertinya diakses.

- Lihat juga: [Type narrowing](#type-narrowing)

<a id="use-api"></a>**use() API** — API React 19 untuk membaca nilai `Promise` atau `Context` langsung di dalam render (termasuk di dalam blok kondisional); saat menerima Promise berstatus pending, `use()` menunda render ke batas `<Suspense>` terdekat.

- Di tiga framework: React (`use(promise)` + `<Suspense>` + `ErrorBoundary`), Next.js (`use(promise)` di Client Component untuk membuka Promise yang dialirkan dari Server Component), Angular (`async` pipe atau `resource()`/`httpResource()` berbasis Signals).
- Lihat juga: [Streaming SSR / Suspense](#streaming-ssr), [Concurrency / Concurrent rendering](#concurrency)

<a id="use-optimistic"></a>**useOptimistic** — Hook React 19 untuk menampilkan state optimistis seketika selama transisi asinkron (`startTransition` atau Form Action) dan otomatis kembali ke state sumber kebenaran bila mutasi selesai atau ditolak.

- Di tiga framework: React (`useOptimistic` + `startTransition`), Next.js (`useOptimistic` bersama Server Actions), Angular (optimistic Signal update atau `rxMethod` + rollback manual di `catchError`).
- Lihat juga: [Optimistic update](#optimistic-update), [Form Actions](#form-actions)

<a id="utility-types"></a>**Utility type** — Sekumpulan tipe transformasi bawaan TypeScript (`Pick`, `Omit`, `Partial`, `Required`, `Readonly`, `Record`, `ReturnType`, `Awaited`, `NonNullable`) untuk menurunkan kontrak DTO secara konsisten.

- Lihat juga: [Generics](#generics), [Mapped type](#mapped-type)

---

<a id="v"></a>

## V

<a id="vary-header"></a>**Vary header** — Header respons HTTP (misalnya `Vary: Origin, Accept-Encoding`) yang memberi tahu browser dan CDN daftar header request penentu variasi salinan cache agar respons CORS atau terkompresi tidak salah tertukar antar-klien.

- Lihat juga: [Cache-Control](#cache-control), [CORS](#cors), [ETag](#etag)

<a id="view-encapsulation"></a>**ViewEncapsulation** — Fitur Angular (`Emulated`, `None`, `ShadowDom`) yang mengisolasi aturan CSS komponen agar tidak bocor ke komponen lain.

<a id="virtualization"></a>**Virtualization (windowing)** — Teknik performa UI yang hanya me-render node DOM item yang terlihat pada layar viewport dari ribuan baris data.

<a id="vite"></a>**Vite** — Build tool frontend modern berbasis native ES Modules untuk development server HMR cepat dan bundler production berbasis Rolldown (sejak Vite 8) untuk aplikasi SPA seperti React.

- Lihat juga: [Rolldown](#rolldown), [esbuild](#esbuild), [ESM](#esm)

<a id="vitest"></a>**Vitest** — Test runner modern berkecepatan tinggi berbasis graf modul Vite dengan dukungan TypeScript bawaan, fake timer, mocking API, dan lingkungan Happy DOM maupun browser.

- Lihat juga: [Vite](#vite), [Fake timers](#fake-timers), [Testing Trophy](#testing-trophy)

---

<a id="w"></a>

## W

<a id="wcag"></a>**WCAG** (Web Content Accessibility Guidelines) — Standar internasional W3C untuk aksesibilitas web; materi ini menargetkan kepatuhan level AA (kontras warna, navigasi keyboard penuh, struktur semantik, dan dukungan screen reader).

- Lihat juga: [ARIA](#aria), [Focus trap](#focus-trap)

<a id="weakmap"></a>**WeakMap** — Koleksi pasangan kunci-nilai dengan kunci wajib objek atau fungsi serta memegang referensi lemah agar garbage collector tetap dapat membersihkan objek kunci beserta cache-nya otomatis begitu tidak terpakai lagi.

- Lihat juga: [Prototype chain](#prototype-chain), [Memoization](#memoization)

<a id="web-components"></a>**Web Components** (`customElements`) — Standar API bawaan browser untuk mendefinisikan tag HTML kustom lintas framework yang berkomunikasi melalui atribut HTML dan `CustomEvent`.

- Lihat juga: [Micro-Frontends](#micro-frontends), [Strangler Fig](#strangler-fig)

<a id="web-first-assertions"></a>**Web-first assertions** — Assertion asinkron di Playwright (seperti `toBeVisible()` atau `toHaveText()`) yang otomatis melakukan retry secara reaktif hingga kondisi DOM terpenuhi atau timeout habis, menggantikan `sleep`/`waitForTimeout`.

- Lihat juga: [Playwright](#playwright), [Page Object Model (POM)](#page-object-model)

<a id="websocket"></a>**WebSocket** — Protokol komunikasi dua arah (full-duplex) persisten di atas satu koneksi TCP/TLS untuk pembaruan real-time berfrekuensi tinggi.

- Lihat juga: [SSE](#sse), [Backpressure](#backpressure)

<a id="web-storage"></a>**Web Storage** (`localStorage` / `sessionStorage`) — API penyimpanan key-value sinkron di browser (±5–10 MB per origin); cocok untuk preferensi UI ringan yang dibungkus parser berversi, namun dilarang untuk token autentikasi karena dapat dibaca script XSS.

- Lihat juga: [IndexedDB](#indexeddb), [HttpOnly cookie](#httponly-cookie), [XSS](#xss)

<a id="web-worker"></a>**Web Worker** — Thread JavaScript latar belakang browser untuk menjalankan komputasi berat (seperti ekspor CSV ribuan baris atau filter lokal kompleks) tanpa memblokir main thread UI.

<a id="workbox"></a>**Workbox** — Kumpulan library produksi dari Google Chrome untuk menyusun Service Worker modern secara deklaratif dengan strategi caching (`NetworkFirst`, `CacheFirst`, `StaleWhileRevalidate`) serta Background Sync.

- Lihat juga: [Service Worker](#service-worker), [PWA](#pwa), [Cache-Control](#cache-control)

---

<a id="x"></a>

## X

<a id="xss"></a>**XSS** (Cross-Site Scripting) — Celah keamanan injeksi script berbahaya ke browser korban melalui input tidak tersanitasi atau penyisipan HTML mentah tidak aman ke DOM.

- Lihat juga: [CSP](#csp), [Trusted Types](#trusted-types), [HttpOnly cookie](#httponly-cookie)

---

<a id="z"></a>

## Z

<a id="zod"></a>**Zod** — Library validasi skema TypeScript-first yang menjadi standar de facto untuk memvalidasi input form client, response DTO API eksternal, maupun payload Server Actions di server.

<a id="zoneless"></a>**Zoneless** — Mode eksekusi modern Angular (menjadi default sejak Angular 22) yang menghilangkan `Zone.js` dengan mengandalkan Signals serta penjadwalan perubahan lokal agar bundle lebih ringan dan stack trace lebih bersih.

- Lihat juga: [Change detection](#change-detection), [Signal](#signal), [NgZone](#ngzone)

<a id="zustand"></a>**Zustand** — Library manajemen client state React minimalis berbasis hook dan selector atomik (`useShallow`) tanpa mewajibkan hierarki Provider global (khusus Next.js tetap dipasangkan dengan Context per-tree agar aman SSR).

- Lihat juga: [NgRx SignalStore](#ngrx-signalstore)

---

<a id="istilah-domain-dan-regulasi-indonesia"></a>

## Istilah domain dan regulasi Indonesia

| Istilah | Kepanjangan / arti | Konteks di materi | Saran nama di kode |
|---|---|---|---|
| **IDR** | Indonesian Rupiah (kode mata uang ISO 4217) | Disimpan dan dihitung dalam integer rupiah (tanpa floating-point), diformat memakai `Intl.NumberFormat('id-ID')` di layer tampilan. | `priceIdr`, `amountIdr` |
| **Maker-Checker** | Prinsip kontrol ganda (dual control) pada perbankan | Pembuat transaksi (`MAKER`) tidak boleh menyetujui (`CHECKER`) transaksi yang dibuatnya sendiri (capstone FinCore). | `makerId`, `checkerId`, `ApprovalStatus` |
| **NIK** | Nomor Induk Kependudukan (16 digit) | Data pribadi sensitif sesuai UU PDP: wajib di-mask di UI tabel dan tidak pernah disimpan di log console maupun URL. | `nik` / `maskedNik` |
| **NPWP** | Nomor Pokok Wajib Pajak (15 atau 16 digit) | Identitas pajak merchant/nasabah korporasi pada modul form kompleks dan onboarding tenant. | `npwp` |
| **QRIS** | Quick Response Code Indonesian Standard | Simulasi pembayaran sandbox berbasis kode QR pada capstone NusaMarket. | `qrisPayload`, `qrisReference` |
| **SNAP BI** | Standar Nasional Open API Pembayaran | Referensi konseptual integrasi dan kontrak payload pembayaran antar-sistem Indonesia. | `snapSignature`, `externalId` |
| <a id="uu-pdp"></a>**UU PDP** | Undang-Undang Perlindungan Data Pribadi (UU No. 27 Tahun 2022) | Memengaruhi desain masking UI, persetujuan akses, penghapusan cache/storage browser saat logout, dan larangan menaruh PII di URL query string. | `hasConsent`, `auditReason` |
| **WIB / WITA / WIT** | Waktu Indonesia Barat/Tengah/Timur (`Asia/Jakarta`, `Asia/Makassar`, `Asia/Jayapura`) | Server & API memakai UTC (ISO-8601); frontend mengonversi ke timezone outlet/cabang hanya pada saat ditampilkan. | `timeZone` (`'Asia/Jakarta'`) |
