# Bab 25: Bank Pertanyaan Interview & Design Review

> **Bagian:** 06 — Latihan, Referensi & Evaluasi | **Level:** Junior → Staff / Frontend Architect | **Prasyarat:** Seluruh Handbook | **Estimasi Baca:** 60 menit

[Daftar Isi](../README.md) | [← Bab 24: Cheatsheet Side-by-Side & Glossary Teknis](./24-cheatsheet-side-by-side-dan-glossary.md) | [Kembali ke Daftar Isi →](../README.md)

---

## Cara Menggunakan Bank Pertanyaan Ini

Pertanyaan di bawah disusun tidak hanya untuk menghadapi wawancara kerja, tetapi juga sebagai **daftar periksa *Design Review*** sebelum tim merilis arsitektur fitur baru. Setiap soal dilengkapi dengan:
- **Apa yang Diuji**: Inti kompetensi yang dicari pewawancara/reviewer.
- **Jawaban Ideal Mendalam**: Penjelasan konsep, komparasi React vs Angular, dan contoh nyata.
- **Red Flags**: Tanda bahaya miskonsepsi yang sering menggugurkan kandidat.

---

## Bagian 1: Level Junior / Entry-Level (10 Pertanyaan)

### Q1. Jelaskan apa yang terjadi di browser dari menerima HTML/CSS hingga piksel tampil, dan mengapa animasi `left` lebih lambat daripada `transform: translateX()`?
- **Apa yang Diuji**: Pemahaman Critical Rendering Path.
- **Jawaban Ideal**: Browser membangun DOM + CSSOM → Render Tree → **Layout/Reflow** (hitung posisi & ukuran) → **Paint** (raster piksel) → **Composite** (gabung layer di GPU). Mengubah `left` memaksa browser mengulang tahap Layout dan Paint di setiap frame (~60x/detik). Mengubah `transform` atau `opacity` hanya menyentuh tahap **Composite** di GPU sehingga mulus 60–120 FPS.
- **Red Flags**: Mengira semua CSS punya biaya performa sama atau menjawab "karena `transform` fitur CSS3 yang lebih baru".

### Q2. Apa urutan eksekusi kode sinkron, `Promise.then`, dan `setTimeout(..., 0)` di Event Loop?
- **Apa yang Diuji**: Event Loop (Call Stack vs Microtask vs Macrotask).
- **Jawaban Ideal**: Semua kode sinkron di Call Stack selesai dulu. Sebelum Event Loop mengambil **satu** Macrotask (`setTimeout`), ia menguras **seluruh** antrean Microtask (`Promise.then`, lanjutan `await`) sampai benar-benar kosong. Urutannya: Sinkron → Semua Microtasks → Render Frame (bila waktunya) → 1 Macrotask.
- **Red Flags**: Mengira `setTimeout(fn, 0)` jalan berbarengan atau lebih dulu daripada `Promise.resolve().then()`.

### Q3. Mengapa memutasi array state dengan `items.push(x)` lalu `setItems(items)` di React atau `itemsSignal.set(items)` di Angular tidak memperbarui UI?
- **Apa yang Diuji**: Referential Equality & Immutability.
- **Jawaban Ideal**: Baik React (`Object.is`) maupun Angular Signals/`OnPush` memeriksa perubahan berdasarkan **referensi alamat memori** (`O(1)`), bukan membandingkan isi array secara rekursif. `push` menjaga alamat objek tetap sama sehingga dianggap tidak berubah. Solusinya gunakan pembaruan immutable (`[...items, x]`).
- **Red Flags**: Menyarankan `JSON.parse(JSON.stringify())` untuk setiap pembaruan state UI sederhana.

### Q4. Apa risiko menggunakan indeks array (`key={index}` / `track $index`) pada daftar yang dapat dihapus, disortir, atau difilter?
- **Apa yang Diuji**: Algoritma rekonsiliasi React & `@for track` Angular.
- **Jawaban Ideal**: Jika item di indeks ke-0 dihapus, item lama indeks ke-1 bergeser menjadi indeks ke-0. Framework mengira elemen ke-0 masih item yang sama, sehingga state DOM internal (misalnya isi `<input>` tak terkontrol atau fokus/animasi) akan **menempel ke item yang salah**. Gunakan ID unik stabil dari domain data.
- **Red Flags**: Menganggap `key`/`track` hanya untuk menghilangkan warning linter di console.

### Q5. Apa itu *Discriminated Union* di TypeScript dan mengapa lebih aman daripada flag `{ isLoading, isError, data }`?
- **Apa yang Diuji**: Pemodelan tipe domain dasar.
- **Jawaban Ideal**: *Discriminated Union* memakai satu tag literal (mis. `status: "loading" | "success" | "error"`) di mana setiap varian hanya membawa properti yang sah untuk status tersebut. Ini mencegah kondisi mustahil seperti `isLoading: true` sekaligus `error: "Failed"`, dan TypeScript otomatis melakukan *type narrowing* di dalam `switch`.
- **Red Flags**: Memakai `any` atau banyak optional field `data?: T; error?: string` di semua status.

### Q6. Jelaskan perbedaan `localStorage`, `sessionStorage`, dan `HttpOnly` Cookie!
- **Apa yang Diuji**: Browser storage & dasar keamanan web.
- **Jawaban Ideal**: `localStorage` persisten lintas tab dan dapat dibaca JS (rentan XSS); `sessionStorage` terisolasi per tab browser; `HttpOnly` Cookie tidak dapat dibaca JavaScript (`document.cookie`) dan dikirim otomatis ke domain server terkait. Untuk cookie sesi/refresh di production, wajib sertakan atribut **`Secure; SameSite=Lax` (atau `Strict`)** serta sebaiknya gunakan prefiks **`__Host-`** untuk mencegah injeksi cookie lintas subdomain, plus proteksi **CSRF** (Origin check / Double-Submit Token).
- **Red Flags**: Menyarankan menyimpan JWT/password di `localStorage` karena "paling gampang diambil dengan `getItem`".

### Q7. Bagaimana komunikasi Parent ↔ Child dilakukan di React 19+ dan Angular v19+?
- **Apa yang Diuji**: Unidirectional Data Flow di kedua framework.
- **Jawaban Ideal**: Keduanya menganut *data down, events up*. React: Parent mengirim props & callback `onAction` (serta `ref` langsung sebagai prop di React 19); Angular v19+: Parent mengikat `[prop]="val"` ke `input()` Signal, mendengarkan `(action)="..."` dari `output()`, atau dua arah `[(value)]` dengan `model()`.
- **Red Flags**: Memanipulasi DOM child dengan `document.querySelector` secara langsung dari parent.

### Q8. Mengapa CORS error terjadi di browser tetapi tidak di `curl` / Postman?
- **Apa yang Diuji**: Pemahaman Same-Origin Policy.
- **Jawaban Ideal**: SOP dan CORS adalah aturan keamanan yang ditegakkan oleh **browser** untuk melindungi sesi user dari situs origin berbeda. `curl` dan Postman tidak menjalankan kebijakan SOP browser. Solusinya server API tujuan harus mengirim header `Access-Control-Allow-Origin` yang sesuai atau memakai proxy/BFF di origin yang sama.
- **Red Flags**: Mengira CORS adalah bug frontend atau menyarankan memasang ekstensi browser "Allow CORS" untuk user production.

### Q9. Kapan kita memakai `<button type="button">` vs `<a href="...">` vs `<div>`?
- **Apa yang Diuji**: Semantic HTML & A11y dasar.
- **Jawaban Ideal**: `<a>` untuk navigasi yang mengubah URL/halaman; `<button>` untuk memicu aksi di halaman (submit, buka modal, tambah keranjang); `<div>` hanya wadah layout tanpa semantik interaksi. Memakai `<div onClick>` merusak navigasi keyboard `Tab`/`Enter` dan screen reader. **Catatan klasik**: di dalam elemen `<form>`, `<button>` tanpa atribut `type` secara default berperilaku sebagai `type="submit"`, sehingga tombol non-submit wajib selalu menulis `type="button"`!
- **Red Flags**: Menggunakan `<div>` untuk semua elemen tombol lalu menambahkan `cursor: pointer`.

### Q10. Apa perbedaan *Named Export* dan *Default Export* terhadap keterbacaan & refactoring kode?
- **Apa yang Diuji**: Kebersihan modul ES6.
- **Jawaban Ideal**: *Named Export* (`export function Button`) memaksa nama simbol konsisten saat diimpor di seluruh codebase, mendukung auto-import/rename refactoring IDE yang lebih akurat, serta memudahkan analisis statis *tree-shaking* oleh bundler. Sebaliknya, pola *default-export object* seperti `export default { fnA, fnB }` menyatukan semua properti ke satu objek tunggal sehingga bundler gagal menyingkirkan utilitas yang tidak terpakai (*dead code*).
- **Red Flags**: Mengirim objek besar sebagai `export default { ... }` lalu mengira semua method tak terpakainya otomatis ikut ter-tree-shake.

---

## Bagian 2: Level Menengah / Mid-Level (11 Pertanyaan)

### Q11. Bandingkan cara kerja Reaktivitas React (Fiber + Compiler) dengan Angular Modern (Signals + Zoneless)!
- **Apa yang Diuji**: Arsitektur internal rendering kedua framework.
- **Jawaban Ideal**: React menggunakan model *top-down snapshot*: perubahan state menjadwalkan eksekusi ulang fungsi komponen dan anaknya untuk membangun Virtual DOM baru, lalu Fiber membandingkannya (*reconciliation*) sebelum menulis diff ke DOM (React Compiler meng-memoize nilai & JSX secara otomatis untuk mengurangi re-render turunan). Angular Signals membentuk grafik ketergantungan reaktif: template di dalam setiap view (`LView` / `ReactiveLViewConsumer`) otomatis melacak Signal apa saja yang ia baca, lalu saat Signal berubah hanya **view lokal terkait** (serta jalur ancestor yang perlu dicek) yang dijadwalkan untuk pembaruan lokal tanpa menyisir seluruh subtree aplikasi dan tanpa memerlukan `Zone.js` (*Zoneless*).
- **Red Flags**: Mengira Virtual DOM selalu lebih cepat dari Real DOM, mengira Angular masih memindai seluruh tree dari root pada setiap klik, atau mengira Angular Signals membypass evaluasi view template sepenuhnya tanpa component/view boundary.

### Q12. Mengapa `useEffect` (React) maupun `effect()` (Angular) dianggap anti-pattern untuk menghitung *derived state*?
- **Apa yang Diuji**: Mental model reaktivitas yang bersih.
- **Jawaban Ideal**: Menyalin prop/signal ke state lain lewat effect menyebabkan **extra render cycle** (*flicker* satu frame berisi data basi), duplikasi *single source of truth*, dan risiko *infinite loop*. Di React hitung langsung saat render (atau `useMemo` bila mahal); di Angular gunakan `computed()` (atau `linkedSignal` bila state juga boleh di-override manual).
- **Red Flags**: Menulis `useEffect(() => setFullName(first + last), [first, last])`.

### Q13. Mengapa `<StrictMode>` di React menjalankan komponen & `useEffect` dua kali di mode development?
- **Apa yang Diuji**: Pemahaman lifecycle & cleanup efek samping.
- **Jawaban Ideal**: StrictMode sengaja melakukan siklus *mount → unmount → remount* efek di development untuk membongkar efek yang tidak murni atau lupa membersihkan resource (misal membuka dua koneksi WebSocket atau menyisakan event listener). Ini bukan terjadi di production build.
- **Red Flags**: Menghapus `<StrictMode>` sebagai "solusi" ketika efek terpicu dua kali.

### Q14. Jelaskan perbedaan `switchMap`, `mergeMap`, `concatMap`, dan `exhaustMap` di RxJS beserta contoh kasus masing-masing!
- **Apa yang Diuji**: Penguasaan async streams dan anti-race-condition di Angular.
- **Jawaban Ideal**:
  - `switchMap`: membatalkan stream lama saat event baru datang (ideal untuk *typeahead search* atau filter).
  - `exhaustMap`: mengabaikan event baru selama stream aktif masih berjalan (wajib untuk *tombol submit pembayaran / login* agar anti double-click).
  - `concatMap`: mengantrekan berurutan FIFO (upload file bertahap atau simpan langkah berurutan).
  - `mergeMap`: menjalankan paralel bersamaan (bulk delete item independen).
- **Red Flags**: Memakai `switchMap` untuk HTTP `POST /pay` atau lupa meletakkan `catchError` di *inner observable*.

### Q15. Bagaimana mencegah *Race Condition* pada pencarian asinkron di React tanpa RxJS?
- **Apa yang Diuji**: `AbortController` & `useEffect` cleanup.
- **Jawaban Ideal**: Di fungsi cleanup `useEffect` (atau melalui `signal` dari TanStack Query `queryFn`), panggil `controller.abort()` sehingga request HTTP lama dibatalkan seketika sebelum request baru dikirim atau sebelum hasil lama sempat memanggil `setState`.
- **Red Flags**: Hanya mengandalkan `setTimeout` debounce tanpa `AbortController`/stale check (request 1 tetap bisa menang lomba jika jaringan request 1 lambat!).

### Q16. Bandingkan React Context API dengan Angular Hierarchical DI (`inject()`, `providers`, `viewProviders`)!
- **Apa yang Diuji**: Pemahaman IoC dan implikasi performanya.
- **Jawaban Ideal**: React Context cukup sederhana untuk menyalurkan data/service ke subtree, tetapi ketika `value` Provider berubah, semua konsumen Context re-render. Angular DI adalah container penuh yang mendukung scoping per-root, per-route, per-komponen (`providers` vs `viewProviders` untuk membedakan akses child template vs `<ng-content>`), abstraksi `InjectionToken`, dan modifier (`optional`, `self`, `skipSelf`, `host`) tanpa memicu render ulang konsumen yang tidak membaca Signal terkait.
- **Red Flags**: Menganggap React Context adalah state management yang teroptimasi seperti Zustand atau Redux.

### Q17. Mengapa React Hook Form (+ Zod) lebih disukai daripada Controlled `useState` untuk form 50 field? Dan apa padanannya di Angular?
- **Apa yang Diuji**: Performa form & arsitektur validasi.
- **Jawaban Ideal**: Controlled `useState` di form besar me-render ulang seluruh pohon form di setiap ketikan karakter. RHF memakai uncontrolled DOM `ref` sehingga mengetik di 1 input tidak me-render input lain, dipadukan Zod untuk tipe TS dan validasi runtime seragam. Di Angular, **Typed Reactive Forms (`NonNullableFormBuilder`)** mengelola kontrol secara terisolasi per `FormControl` secara native, mendukung `AsyncValidatorFn`, dan `ControlValueAccessor` untuk custom component.
- **Red Flags**: Memakai `watch()` di root RHF untuk semua field sehingga manfaat uncontrolled hilang.

### Q18. Jelaskan mekanisme *Optimistic Update* dan langkah wajib agar aman saat gagal di TanStack Query / SignalStore!
- **Apa yang Diuji**: Resiliensi data layer.
- **Jawaban Ideal**: (1) Di `onMutate`, batalkan query aktif (`cancelQueries`) agar fetch lama tidak menimpa optimistik; (2) simpan snapshot cache lama; (3) update cache/UI instan; (4) jika server gagal di `onError`, lakukan **rollback** ke snapshot lama dan beri tahu user; (5) di `onSettled`, selalu lakukan `invalidateQueries` untuk sinkronisasi kebenaran server.
- **Red Flags**: Lupa `cancelQueries` dan lupa `rollback` saat HTTP `409`/`500`.

### Q19. Apa keunggulan `MSW (Mock Service Worker)` dibanding mem-mock `fetch` / `HttpClient` langsung di integration test?
- **Apa yang Diuji**: Strategi Testing Trophy.
- **Jawaban Ideal**: MSW mencegat request pada batas transport keluar (via **Service Worker** di browser/Playwright/Storybook, dan via **`@mswjs/interceptors`** di Node.js test Vitest/Jest tanpa perlu browser) sehingga kode aplikasi tetap menjalankan pipeline HTTP asli (parsing JSON, header `Authorization`, interceptor `HttpInterceptorFn`, retry logic TanStack Query). Mem-mock `fetch` atau service API langsung membuat bug pada interceptor atau serialization lolos dari test.
- **Red Flags**: Mem-mock internal component state atau menguji nama class CSS di test fungsional.

### Q20. Bagaimana Angular `ControlValueAccessor` bekerja dan kapan kita wajib mengimplementasikannya?
- **Apa yang Diuji**: Komponen form reusable di Angular.
- **Jawaban Ideal**: CVA (`writeValue`, `registerOnChange`, `registerOnTouched`, `setDisabledState`) adalah adapter antara model `FormControl` Angular dengan widget custom (misal *Currency Input*, *Rich Text Editor*, *Date Range Picker*). Wajib dipakai setiap kali komponen custom input Design System harus mendukung `[formControl]`, `formControlName`, status `disabled`, dan `touched` secara standar.
- **Red Flags**: Mengirim `FormGroup` mentah sebagai `input()` ke semua komponen UI kecil sehingga komponen UI terikat mati pada struktur form tertentu.

### Q21. Apa bedanya `useTransition` dan `useDeferredValue` di React 19?
- **Apa yang Diuji**: Concurrent UI scheduling.
- **Jawaban Ideal**: `useTransition` membungkus **pembaruan state / async Action** (`startTransition`) untuk menandai transisi sebagai non-urgent dan memberi flag `isPending`. `useDeferredValue` membungkus sebuah **nilai prop/state** (berguna saat kita tidak mengontrol pemanggil `setState`) sehingga render anak yang berat tertinggal sementara input tetap responsif.
- **Red Flags**: Mengira `useTransition` membuat CPU lebih cepat secara ajaib seperti Web Worker.

---

## Bagian 3: Level Senior / Staff / Frontend Architect (11 Pertanyaan)

### Q22. Desain mekanisme *Silent Refresh Token* agar aman dari XSS sekaligus tahan 5 request `401` paralel!
- **Apa yang Diuji**: Frontend Security + Concurrency Control.
- **Jawaban Ideal**: Jangan simpan refresh token di `localStorage` (rawan XSS); gunakan **BFF Session (`__Host-` `HttpOnly; Secure; SameSite` cookie)** atau In-Memory Access Token + `HttpOnly` Refresh Cookie. Untuk mencegah *Refresh Storm* (yang memicu *token reuse detection* pada Refresh Token Rotation), gunakan **Single-Flight Mutex Queue**:
  - **React**: Bungkus dalam factory `createAuthFetchClient` yang terisolasi per instance (aman untuk SSR) dengan 1 `refreshInFlightPromise` yang di-await bersama oleh pemanggil 401 paralel + `finally` reset + `isTrustedApiOrigin` + stale-token guard.
  - **Angular**: Gunakan service DI `@Injectable({ providedIn: "root" })` (`TokenRefreshCoordinatorService`) dengan `refreshInFlight$` + `shareReplay({ bufferSize: 1, refCount: true })` + `finalize(() => (this.refreshInFlight$ = null))` bersama `HttpInterceptorFn` dan `HttpContextToken` (`SKIP_AUTH`, `IS_AUTH_RETRY`) — hindari variabel module global `BehaviorSubject` yang rawan bocor lintas-request SSR dan bisa mengalami *infinite hang* saat refresh error!
- **Red Flags**: Memanggil `/auth/refresh` terpisah untuk tiap request 401, menaruh state token di global module SSR, atau menyimpan token di `localStorage`.

### Q23. Bagaimana Anda melindungi aplikasi frontend dari XSS, CSRF, dan kebocoran secret?
- **Apa yang Diuji**: Defense-in-depth Security.
- **Jawaban Ideal**: XSS → andalkan auto-escaping JSX/template, sanitasi HTML kaya dengan `DOMPurify`, larang `bypassSecurityTrustHtml` pada input user, dan aktifkan **CSP ketat + Trusted Types**. CSRF → `SameSite=Lax/Strict`, validasi header `Origin`, dan Anti-CSRF token pada endpoint mutasi berbasis cookie. Secrets → jangan taruh secret key di variabel `VITE_*`/`NEXT_PUBLIC_*`/`environment.ts`; simpan rahasia di BFF/Server Actions.
- **Red Flags**: Mengira `NEXT_PUBLIC_` aman karena "file env tidak di-commit ke Git".

### Q24. Jelaskan perbedaan *React Server Components (Next.js App Router)* dengan *Angular SSR + `@defer` Incremental Hydration*!
- **Apa yang Diuji**: Pemahaman mendalam arsitektur rendering modern.
- **Jawaban Ideal**: RSC mengeksekusi komponen murni di server dan **tidak pernah mengirim JS komponen server tersebut ke browser** (menghemat bundle size permanen). Angular SSR mengirim HTML penuh dan melakukan non-destructive hydration + `EventReplay` + `TransferState`, sementara `@defer (hydrate on viewport/interaction)` di Angular v19+ menunda pengunduhan dan eksekusi JS hidrasi subtree non-kritis hingga benar-benar dibutuhkan.
- **Red Flags**: Mengira SSR berarti komponen hanya jalan di server dan tidak perlu kode hidrasi di client (pada komponen interaktif).

### Q25. Sebuah halaman dashboard mengalami skor INP buruk (480ms) saat user mengetik filter di tabel 15.000 baris. Bagaimana Anda mem-profiling dan memperbaikinya?
- **Apa yang Diuji**: Metodologi diagnosis performa (*Measure first, optimize second*).
- **Jawaban Ideal**: Buka Chrome DevTools Performance / React & Angular Profiler untuk mendeteksi apakah bottleneck berasal dari: (1) DOM node berlebih → terapkan **List Virtualization** (`@tanstack/react-virtual` / `@angular/cdk/scrolling`), (2) komputasi filtering berat memblokir main thread (>50ms Long Task) → pindah ke **Web Worker** atau pecah dengan `useDeferredValue`/Signals, (3) re-render subtree tak perlu → cek React Compiler/`memo` atau Angular `OnPush`/Zoneless, (4) *Layout Thrashing* → batch read sebelum write.
- **Red Flags**: Langsung membungkus seluruh komponen dengan `React.memo` secara acak tanpa mem-profiling terlebih dahulu.

### Q26. Kapan *Clean / Hexagonal Architecture* penuh di frontend bermanfaat, dan kapan menjadi *over-engineering*?
- **Apa yang Diuji**: Pragmatisme arsitektur.
- **Jawaban Ideal**: Bermanfaat saat domain memiliki aturan bisnis kompleks independen dari UI (fintech kalkulasi kredit, offline-first sync engine, kode dipakai lintas Web + React Native). Menjadi *over-engineering* di aplikasi CRUD/e-commerce standar di mana membuat 4 lapisan abstraction per endpoint hanya menambah boilerplate tanpa proteksi nyata. Default pragmatis: Feature-Based / FSD dengan **ACL Mapper + Facade + Boundary Linting**.
- **Red Flags**: Memaksakan 6 folder per fitur pada aplikasi beranggotakan 3 orang selama 2 bulan.

### Q27. Mengapa *Barrel Files* (`index.ts`) berlebihan sering memicu masalah performa & *circular dependency* di proyek besar?
- **Apa yang Diuji**: Bundler & module graph internals.
- **Jawaban Ideal**: Ketika file `A` mengimpor `utilX` dari `shared/index.ts`, bundler atau test runner (Vitest/Jest) sering harus memuat dan mengevaluasi seluruh modul yang diekspor ulang oleh `index.ts` tersebut, memperlambat unit test secara masif dan mudah menciptakan siklus `A -> index.ts -> B -> index.ts -> A`. Gunakan `index.ts` hanya di batas Public API *feature/library*, jangan di tiap subfolder internal.
- **Red Flags**: Menaruh `index.ts` di setiap folder tanpa tahu dampaknya ke graph dependensi.

### Q28. Bandingkan **Nx** vs **Turborepo** dan kapan **Micro-Frontends (MFE)** justru merugikan perusahaan?
- **Apa yang Diuji**: Skala enterprise & Conway's Law.
- **Jawaban Ideal**: Turborepo unggul sebagai task runner minimalis berkecepatan tinggi di ekosistem React/Next.js; Nx menawarkan ekosistem lebih lengkap (*project graph*, generators, module boundary enforcement, dukungan kelas satu untuk Angular maupun polyglot React+Angular). MFE adalah pola organisasi untuk memecah jadwal deploy antar **banyak tim otonom besar (40+ engineers)**. Jika tim kecil (<15 orang) menerapkan MFE, mereka menanggung kompleksitas version mismatch singleton, duplikasi CSS/JS, dan susahnya integrasi test tanpa mendapat keuntungan otonomi rilis — Modular Monolith jauh lebih tepat.
- **Red Flags**: Memilih Micro-Frontends untuk proyek beranggotakan 5 developer agar "terlihat skalabel".

### Q29. Bagaimana Anda melakukan *End-to-End Distributed Tracing* dari browser React/Angular hingga database backend?
- **Apa yang Diuji**: Production Observability.
- **Jawaban Ideal**: Gunakan **OpenTelemetry Browser SDK** yang menginstrumentasi `fetch`/XHR (React fetch wrapper / Angular `HttpInterceptorFn`) untuk menyuntikkan header standar W3C **`traceparent`** hanya ke origin API tepercaya (`propagateTraceHeaderCorsUrls`). Backend API **wajib** mengizinkan `traceparent, tracestate` di header CORS **`Access-Control-Allow-Headers`** agar preflight tidak memblokir request, lalu meneruskan *Trace ID* yang sama ke microservice & span database, digabungkan dengan Sentry + hidden source maps CI serta RUM Web Vitals.
- **Red Flags**: Hanya mengandalkan `console.log` atau lupa menambahkan `traceparent` ke konfigurasi CORS backend sehingga seluruh panggilan API gagal preflight di production.

### Q30. Bagaimana cara merancang "Build Once, Deploy Anywhere" untuk container Docker SPA yang berbeda URL API antara Staging dan Production?
- **Apa yang Diuji**: DevOps frontend.
- **Jawaban Ideal**: Karena `VITE_*` atau `environment.ts` dibekukan saat build time, simpan konfigurasi dinamis di `/assets/env.js` atau `runtime-config.json` yang di-generate oleh container entrypoint (`envsubst`) saat container menyala, diberi header `Cache-Control: no-store`, dan dibaca oleh aplikasi sebelum mount (`main.tsx` / Angular `provideAppInitializer`). Sementara aset bundle ber-hash diberi `max-age=31536000, immutable` dan `index.html` diberi `no-cache`.
- **Red Flags**: Menjalankan `pnpm build` ulang di CI untuk masing-masing environment Staging dan Production.

### Q31. Bagaimana merencanakan migrasi codebase Angular v12 (NgModules + Zone.js) atau React 16 (Class Components) tanpa menghentikan fitur bisnis?
- **Apa yang Diuji**: Manajemen risiko teknis (*Strangler Fig*).
- **Jawaban Ideal**: Tolak *Big Bang Rewrite*. Gunakan *Strangler Fig Pattern*: rute baru dibangun dengan arsitektur modern di balik reverse proxy/router shell yang sama; lakukan upgrade bertahap versi demi versi dengan AST codemods (`ng update`, `ng g @angular/core:standalone`, `control-flow` schematic, atau React 19 codemod); perketat CI quality gates (Playwright untuk alur kritis dulu sebelum menyentuh kode legacy).
- **Red Flags**: Mengusulkan "membekukan fitur selama 8 bulan untuk menulis ulang dari awal".

### Q32. Kapan Anda akan merekomendasikan React 19 + Next.js vs Angular v19+ + Nx kepada CTO?
- **Apa yang Diuji**: Executive ADR decision making.
- **Jawaban Ideal**: Pilih **React + Next.js** untuk aplikasi publik SEO-critical, e-commerce/media, butuh RSC/Edge ISR, UI kustom eksperimental cepat, atau berbagi logika dengan React Native. Pilih **Angular + Nx** untuk portal internal enterprise besar/fintech/ERP multi-squad berumur panjang (5–10 tahun) dengan form regulasi sangat kompleks, kebutuhan struktur seragam *out-of-the-box*, dan kepastian jalur upgrade multi-tahun. Faktor penentu akhir juga menimbang kesiapan talent tim saat ini.
- **Red Flags**: Menjawab berdasarkan preferensi pribadi ("React selalu lebih bagus karena populer" atau "Angular selalu lebih profesional").

---

## Bagian 4: 3 Skenario Frontend System Design (Wawancara Staff / Architect)

Gunakan kerangka **RADIO** saat menjawab soal System Design: **R**equirements (Fungsional & Non-Fungsional) → **A**rchitecture & Tech Stack → **D**ata Model & State → **I**nterface/API Contracts → **O**ptimization, Security & Observability.

### Skenario Design 1: Realtime Financial Trading / Fraud Monitoring Grid
- **Prompt**: Rancang antarmuka web yang menampilkan 20.000 baris mutasi transaksi live dengan pembaruan WebSocket hingga 200 tick/detik, filter multi-kolom instan, dan tombol aksi "Freeze Account" dengan konfirmasi 2-mata (*Maker-Checker*).
- **Poin Arsitektur Kunci yang Diharapkan**:
  - **Transport & Backpressure**: WebSocket dengan *exponential backoff + jitter* dan heartbeat; agregasi batch update per 200–250ms (`bufferTime` + `toReversed()` di Angular RxJS atau batching queue di `useRef` React) dengan batas sliding window `.slice(0, 5000)` di store agar memori tetap konstan dan tidak memicu render 200x/detik.
  - **Rendering Performance**: List Virtualization (`@angular/cdk/scrolling` atau `@tanstack/react-virtual`) + Web Worker untuk sorting/filtering 20.000 baris di luar main thread.
  - **Safety**: Tombol aksi memakai `exhaustMap` / pending lock + `Idempotency-Key` + ABAC UI guard (`makerId !== currentUserId`), diiringi BFF `HttpOnly` cookie session.

### Skenario Design 2: High-Traffic Flash Sale E-Commerce Storefront & Checkout
- **Prompt**: Rancang platform belanja online dengan trafik puncak 50.000 user bersamaan saat flash sale pukul 12:00, halaman produk ramah SEO, harga/stok real-time, keranjang lintas tab, dan pembayaran QRIS dengan pembaruan status otomatis.
- **Poin Arsitektur Kunci yang Diharapkan**:
  - **Rendering Strategy**: Next.js App Router (RSC + ISR `revalidateTag` untuk deskripsi/foto produk statis agar di-serve CDN, dikombinasikan dengan `<Suspense>` streaming atau client island TanStack Query ber-`staleTime` singkat untuk stok live) — atau Angular SSR Hybrid + `@defer (hydrate on viewport)`.
  - **State Split**: Zustand (persisted ke `localStorage` + disinkronkan eksplisit antar tab lewat listener event **`storage`** atau **`BroadcastChannel`**) untuk keranjang lokal, TanStack Query untuk server cache, RHF + Zod untuk form pengiriman.
  - **Checkout Resilience**: `Idempotency-Key` UUID per transaksi, validasi harga ulang 100% di server (bukan dari payload browser), dan **SSE** untuk mendengarkan konfirmasi webhook pembayaran tanpa polling membabi-buta.

### Skenario Design 3: Offline-First Multi-Tenant Inspection App (Lokasi Minim Sinyal)
- **Prompt**: Rancang aplikasi inspeksi lapangan dengan form 40 field + upload 5 foto per laporan yang harus berfungsi 100% saat offline total selama 6 jam di area tambang, lalu sinkron otomatis saat online tanpa duplikasi atau kehilangan data.
- **Poin Arsitektur Kunci yang Diharapkan**:
  - **Storage & Caching**: Service Worker (`@angular/service-worker` atau Workbox PWA, mengecualikan `/assets/env.js`) untuk aset app shell; **IndexedDB** sebagai penyimpanan draft form & antrean **Outbox Queue** (payload JSON + Blob foto terkompresi + `idempotencyKey` UUID), disertai permintaan `navigator.storage.persist()` agar browser tidak otomatis menghapus data offline saat memori perangkat penuh.
  - **Sync Engine**: Gabungkan Background Sync API (Chromium) dengan fallback lintas-browser (Safari/Firefox) lewat listener `window.addEventListener("online", ...)` + pemicu saat aplikasi kembali ke foreground (`visibilitychange`), memproses Outbox berurutan (`concatMap` / sequential `async` loop + header `If-Match`) dan mengarahkan `409 Conflict` ke antrean resolusi manual.
  - **Security & Multi-Tenant**: Runtime config per tenant, Design Tokens CSS variables untuk theming, serta enkripsi atau pembersihan IndexedDB saat user logout di perangkat bersama!

---

[Daftar Isi](../README.md) | [← Bab 24: Cheatsheet Side-by-Side & Glossary Teknis](./24-cheatsheet-side-by-side-dan-glossary.md) | [Kembali ke Daftar Isi →](../README.md)
