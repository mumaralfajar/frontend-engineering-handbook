# Bab 24: Cheatsheet Side-by-Side & Glossary Teknis

> **Bagian:** 06 — Latihan, Referensi & Evaluasi | **Level:** Semua Level | **Prasyarat:** Referensi Pendamping Seluruh Bab | **Estimasi Baca:** Referensi Cepat

[Daftar Isi](../README.md) | [← Bab 23: Panduan Solusi & Code Review Labs](./23-panduan-solusi-dan-review-labs.md) | [Bab Berikutnya: Bank Pertanyaan Interview & Design Review →](./25-bank-pertanyaan-interview-dan-design-review.md)

---

## Bagian A: Tabel Translasi Cepat React 19+ ↔ Angular v19+ (36 Pola Harian)

Gunakan tabel ini sebagai kamus penerjemahan instan ketika berpindah antara codebase React dan Angular.

```mermaid
flowchart LR
    M["Konsep UI Universal"] --> R["React 19+ (Function / JSX / Hooks / Fiber)"]
    M --> A["Angular v19+ (Standalone Class / Template / Signals / DI)"]
```

| # | Konsep / Kebutuhan | React 19+ Idiom | Angular v19+ Idiom |
| :-: | :--- | :--- | :--- |
| 1 | **Deklarasi Komponen** | `export function Card(props: Props) { return <div />; }` | `@Component({ selector: "app-card", template: "..." }) export class CardComponent {}` *(standalone default)* |
| 2 | **Local State** | `const [count, setCount] = useState(0);` | `count = signal(0);` (`this.count.set(1)` / `.update(c => c + 1)`) |
| 3 | **Derived State (Memoized)** | `const total = useMemo(() => a + b, [a, b]);` *(atau inline + React Compiler)* | `total = computed(() => this.a() + this.b());` |
| 4 | **Resettable Dependent State** | Reset via `key={categoryId}` pada child atau sinkronisasi handler | `selected = linkedSignal(() => this.options()[0]);` |
| 5 | **Complex Local State** | `const [state, dispatch] = useReducer(reducer, init);` | Encapsulated `Signal` Service atau `@ngrx/signals` `signalStore` |
| 6 | **Side Effect Sinkronisasi** | `useEffect(() => { ...; return () => cleanup(); }, [deps]);` | `effect((onCleanup) => { ...; onCleanup(() => cleanup()); });` |
| 7 | **DOM Pre-Paint / Browser-Only** | `useLayoutEffect(() => ..., [deps]);` | `afterNextRender(() => ...)` / `afterRenderEffect(() => ...)` |
| 8 | **Input / Props Opsional** | `function Comp({ size = "md" }: Props)` | `size = input<"sm" \| "md">("md");` |
| 9 | **Input / Props Wajib** | `interface Props { id: string; }` | `id = input.required<string>();` |
| 10 | **Output / Event Callback** | `onSave: (val: Data) => void` → `onSave(data)` | `save = output<Data>();` → `this.save.emit(data)` |
| 11 | **Two-Way Binding** | `value: string; onValueChange: (v: string) => void` | `value = model.required<string>();` (`[(value)]="..."`) |
| 12 | **Default Slot / Children** | `{children}` | `<ng-content />` |
| 13 | **Named Slot Projection** | Prop bertipe `ReactNode` (`headerSlot={<Title />}`) | `<ng-content select="[slot=header]" />` |
| 14 | **Parameterized Item Template** | Render prop: `renderRow={(item) => <Row item={item} />}` | `<ng-template #row let-item>` + `[ngTemplateOutlet]` |
| 15 | **Conditional Rendering** | `{isOpen ? <Panel /> : <Empty />}` | `@if (isOpen()) { <app-panel /> } @else { <app-empty /> }` |
| 16 | **Switch Multi-Cabang** | `switch` statement atau object map `{ [status]: <Tag /> }` | `@switch (status()) { @case ("PAID") { ... } @default { ... } }` |
| 17 | **List Rendering & Identity** | `{items.map(i => <li key={i.id}>{i.name}</li>)}` | `@for (i of items(); track i.id) { <li>{{ i.name }}</li> } @empty { ... }` |
| 18 | **Variabel Lokal Template** | `const full = a + b;` di badan fungsi JSX | `@let full = a() + b();` |
| 19 | **Akses DOM Element** | `const inputRef = useRef<HTMLInputElement>(null);` (React 19: kirim `ref` langsung sebagai prop!) | `inputRef = viewChild.required<ElementRef<HTMLInputElement>>("el");` |
| 20 | **ID Aksesibilitas Unik (SSR-Safe)** | `const id = useId();` | Counter/service ID unik deterministik *(hindari `crypto.randomUUID()` saat SSR!)* |
| 21 | **Context / Dependency Injection** | `createContext` + `useContext` (atau `use(Context)` di React 19) | `@Injectable()` / `InjectionToken` + `inject(Token)` |
| 22 | **Reuse Logika Stateful** | Custom Hook (`usePagination()`) | Injectable Service atau helper function memakai `inject()` + Signals |
| 23 | **Behavior Tambahan pada Element** | Custom Hook + props (`{...triggerProps}`) | Directive + `hostDirectives: [TrackClickDirective]` |
| 24 | **Format Data di Template** | Helper pure function (`formatIDR(price)`) | Pure `@Pipe({ name: "rupiah", pure: true })` (`{{ price \| rupiah }}`) |
| 25 | **Isolasi CSS Komponen** | CSS Modules (`.module.css`) / Tailwind CSS | Default `ViewEncapsulation.Emulated` + `:host` |
| 26 | **Lazy Loading Komponen / Route** | `React.lazy(() => import("./Page"))` + `<Suspense>` | `loadComponent: () => import("./page").then(m => m.PageComponent)` atau `@defer` |
| 27 | **Route Params & Query Binding** | `useParams()` + `useSearchParams()` / TanStack `useSearch()` | `withComponentInputBinding()` langsung ke `input()` Signal |
| 28 | **Route Guard (Auth / Unsaved)** | Loader `redirect()` + `<Outlet />` / `useBlocker()` | Functional `CanActivateFn`, `CanMatchFn`, `CanDeactivateFn` |
| 29 | **Form Enterprise Kompleks** | React Hook Form + Zod (`useFieldArray`) / React 19 `useActionState` | Typed Reactive Forms (`NonNullableFormBuilder`, `FormArray`, `ControlValueAccessor`) |
| 30 | **Async Cancel (Race Condition)** | `AbortController` di `useEffect` / TanStack Query `signal` | RxJS `switchMap(...)` atau `rxResource()` / `httpResource()` *(exp. v19/v19.2+)* |
| 31 | **Prevent Double Submit** | `isPending` lock + `idempotencyKey` | RxJS `exhaustMap(...)` + `idempotencyKey` |
| 32 | **HTTP Pipeline / Auth Queue** | Factory `createAuthFetchClient` / Axios interceptor | Functional `HttpInterceptorFn` (`withInterceptors([...])`) |
| 33 | **Server Cache & Optimistic UI** | TanStack Query (`useQuery`, `useMutation` rollback) | `@tanstack/angular-query-experimental` / `httpResource` *(exp. v19.2+)* / NgRx SignalStore |
| 34 | **Client Global Store** | Zustand / Redux Toolkit | Signal Service / NgRx SignalStore / NgRx Store + Effects |
| 35 | **Error Boundary / Recovery** | `<ErrorBoundary>` *(class / `react-error-boundary`)* + `createRoot` `onCaughtError` | Global `ErrorHandler` + `catchError` + `@defer { } @error { }` |
| 36 | **Testing Komponen Utama** | Vitest + React Testing Library (`userEvent`) + MSW | Vitest/Jest + `@testing-library/angular` / `ComponentHarness` + MSW |

---

## Bagian B: Quick Reference CLI, RxJS Flattening & Rendering Modes

### 1. Perbandingan Perintah CLI Harian

| Tugas Developer | React (Vite / Next.js) | Angular (`@angular/cli` v19+) |
| :--- | :--- | :--- |
| **Buat Project Baru** | `pnpm create vite my-app --template react-ts` atau `pnpm create next-app` | `ng new my-app --ssr --experimental-zoneless` *(v19; `--zoneless` di v20.2+)* |
| **Jalankan Dev Server** | `pnpm dev` | `ng serve` (atau `pnpm start`) |
| **Generate Komponen / Service** | Manual / generator eksternal (Nx/Plop) | `ng g c features/cart/cart-drawer` / `ng g s core/auth` |
| **Production Build** | `pnpm build` (`vite build` / `next build`) | `ng build` (`@angular/build:application`) |
| **Upgrade Mayor & Codemod** | Update manual per library + `npx codemod@latest ...` | `ng update @angular/core @angular/cli` |

### 2. Ringkasan Cepat Operator RxJS Penentu Anti-Bug

| Operator | Efek Saat Event Baru Tiba | Gunakan Untuk | Hindari Untuk |
| :--- | :--- | :--- | :--- |
| **`switchMap`** | Batalkan inner observable lama, pindah ke yang baru | Typeahead search, GET detail saat param route berubah | HTTP `POST`/`PUT`/`DELETE` pembayaran/simpan |
| **`exhaustMap`** | Abaikan event baru hingga proses sekarang selesai | Submit pembayaran, tombol Login, trigger Refresh | Pencarian ketikan user (ketikan terakhir terabaikan!) |
| **`concatMap`** | Antrekan berurutan FIFO satu per satu | Upload chunk berurutan, mutasi dengan ketergantungan urutan | Search responsif |
| **`mergeMap`** | Jalankan semua paralel tanpa antre | Hapus banyak item independen bersamaan | Operasi yang harus terurut |

---

## Bagian C: Glossary Istilah Teknis Frontend & Arsitektur (114 Istilah, A–Z)

### A
1. **ABAC (Attribute-Based Access Control)**: Model otorisasi berbasis atribut dinamis (misal pemilik data atau batas nominal transaksi), melengkapi role statis RBAC.
2. **AbortController / AbortSignal**: Web API standar untuk membatalkan operasi asinkron seperti `fetch` atau event listener secara deterministik.
3. **ACL (Anti-Corruption Layer)**: Lapisan penerjemah (mapper) yang mengisolasi model domain frontend dari perubahan skema DTO backend eksternal.
4. **ADR (Architecture Decision Record)**: Dokumen ringkas berisi konteks, keputusan arsitektur, opsi yang dipertimbangkan, serta trade-off/konsekuensinya.
5. **AOT (Ahead-of-Time) Compilation**: Kompilasi template HTML/komponen Angular menjadi instruksi JavaScript pada saat *build time* (bukan di browser), menghasilkan bundle lebih cepat dan type checking saat compile.
6. **ARIA (Accessible Rich Internet Applications)**: Atribut HTML (`role`, `aria-expanded`, `aria-live`) untuk menjelaskan peran dan state komponen UI dinamis ke teknologi bantu (*screen reader*).
7. **Async Validator**: Fungsi validasi form yang melakukan pemeriksaan ke backend (misal cek keunikan email/SWIFT) secara asinkron.

### B
8. **Backpressure**: Strategi mengendalikan aliran data berkecepatan tinggi (seperti WebSocket 300 pesan/detik) agar tidak membanjiri UI/memori (mis. via `bufferTime` atau `auditTime`).
9. **Barrel File**: File `index.ts` yang mengekspor ulang simbol dari modul internal untuk membentuk *Public API* terkelola; berbahaya bila disalahgunakan secara berlapis karena memicu *circular dependency*.
10. **BFF (Backend-for-Frontend)**: Layanan backend perantara khusus untuk satu UI web/mobile guna mengorkestrasi API, menyembunyikan secret, dan menyimpan session cookie aman.
11. **Branded Type**: Teknik tipe nominal di TypeScript (`string & { readonly __brand: unique symbol }`) tanpa overhead runtime untuk mencegah tertukarnya dua ID yang sama-sama bertipe `string`.
12. **Bundle Budget**: Batas ukuran maksimal file JavaScript/CSS hasil build yang ditegakkan otomatis di CI (bawaan di `angular.json`, atau `size-limit` di React).

### C
13. **Call Stack**: Struktur data LIFO di engine JS yang mencatat konteks eksekusi fungsi sinkron yang sedang berjalan.
14. **Cascade Layers (`@layer`)**: Fitur CSS modern untuk mengontrol prioritas spesifisitas antar lapisan CSS (tokens, reset, vendor UI, utilities) secara deterministik.
15. **Change Detection**: Mekanisme Angular memeriksa perubahan state untuk memperbarui DOM (berevolusi dari `Default` Zone.js → `OnPush` → `Zoneless` dengan local view check berbasis Signals).
16. **Circular Dependency**: Dua modul atau lebih yang saling mengimpor satu sama lain; sering menyebabkan `undefined` saat runtime dan merusak tree-shaking.
17. **Closure**: Kemampuan fungsi mengingat dan mengakses variabel dari *lexical scope* tempat ia dibuat meskipun fungsi luarnya sudah selesai berjalan.
18. **CLS (Cumulative Layout Shift)**: Metrik Core Web Vitals yang mengukur seberapa sering elemen halaman bergeser tiba-tiba saat dimuat (target ≤ 0.1).
19. **Code Splitting**: Memecah bundle aplikasi menjadi chunk kecil yang diunduh hanya ketika rute atau fitur tertentu dibuka (*lazy loading*).
20. **Cold Observable**: Observable RxJS yang baru memulai eksekusinya saat di-subscribe dan menghasilkan eksekusi independen bagi setiap subscriber (mis. `HttpClient.get`).
21. **ComponentHarness**: Abstraksi Page Object resmi dari Angular CDK (`@angular/cdk/testing`) untuk menguji komponen UI kompleks tanpa terikat pada struktur DOM internalnya.
22. **Composite (Browser Pipeline)**: Tahap akhir rendering pipeline di GPU yang menggabungkan layer bitmap (animasi `transform` dan `opacity` berjalan di tahap ini tanpa Layout/Paint).
23. **Compound Component**: Pola desain UI di mana komponen induk dan anak-anaknya (`<Accordion>` + `<Accordion.Item>`) berbagi state implisit lewat Context / DI.
24. **Concurrency / Concurrent Rendering**: Kemampuan React Fiber memprioritaskan interaksi mendesak (ketikan user) di atas pembaruan UI berat (`useTransition`, `useDeferredValue`).
25. **Container Query (`@container`)**: Fitur CSS agar komponen merespons lebar kontainer induknya, bukan lebar layar viewport keseluruhan.
26. **Content Projection**: Mekanisme Angular (`<ng-content>`) untuk menyisipkan markup HTML dari komponen parent ke slot di dalam komponen child.
27. **ControlValueAccessor (CVA)**: Interface Angular yang menjembatani komponen custom agar bisa terikat mulus dengan `formControlName` dan `ngModel`.
28. **CORS (Cross-Origin Resource Sharing)**: Mekanisme header HTTP dari server yang mengizinkan browser di origin berbeda membaca respons API.
29. **CRP (Critical Rendering Path)**: Urutan langkah browser mengubah HTML/CSS/JS menjadi piksel di layar (DOM → CSSOM → Render Tree → Layout → Paint → Composite).
30. **CSP (Content Security Policy)**: Header keamanan HTTP yang membatasi sumber script, style, base URI, dan frame yang diizinkan berjalan di browser untuk memitigasi XSS.
31. **CSR (Client-Side Rendering)**: Pola rendering di mana server mengirim HTML kosong dan seluruh UI dibangun oleh JavaScript di browser.
32. **CSRF (Cross-Site Request Forgery)**: Serangan di mana situs pihak ketiga memaksa browser korban mengirim request membawa cookie sesi yang sedang aktif ke situs target.

### D
33. **Debounce**: Menunda eksekusi fungsi hingga pengguna berhenti memicu event selama jeda waktu tertentu (misal 300ms pada kotak pencarian).
34. **Dependency Injection (DI)**: Pola desain di mana dependensi diberikan dari luar (*container/injector*) alih-alih diinstansiasi langsung di dalam kelas/komponen.
35. **Derived State**: Nilai yang dapat dihitung sepenuhnya dari state/props lain; harus dihitung saat render atau dengan `computed()`, bukan disalin via `useEffect`.
36. **Design Tokens**: Variabel nilai desain atomik dan semantik (`--surface-canvas`, `--action-primary-bg`) yang dibagikan lintas tema dan framework.
37. **Discriminated Union**: Gabungan tipe TypeScript dengan satu properti pembeda literal (*tag*) untuk memodelkan state mesin yang ketat.
38. **DomSanitizer**: Layanan keamanan bawaan Angular yang membersihkan HTML/URL berpotensi berbahaya sebelum dirender di DOM.

### E
39. **Effect (`useEffect` / Angular `effect`)**: Mekanisme menjalankan side effect eksternal terhadap state UI; bukan untuk menyinkronkan derived state.
40. **Error Boundary**: Komponen React (class / `react-error-boundary`) yang menangkap error JavaScript pada subtree anaknya agar aplikasi tidak mengalami crash total (*White Screen*).
41. **esbuild**: Bundler dan transpiler JavaScript/TypeScript ultra-cepat berbasis Go yang menggerakkan dev pre-bundling Vite dan Angular Application Builder.
42. **ESM (ECMAScript Modules)**: Sistem modul statis standar JavaScript (`import`/`export`) yang memungkinkan analisis *tree-shaking*.
43. **Event Loop**: Mekanisme penjadwalan runtime JavaScript yang mengoordinasikan Call Stack, Web APIs, Microtask Queue, Macrotask Queue, dan Render Frame.
44. **Event Replay**: Kemampuan Angular Hydration merekam klik pengguna sebelum JavaScript selesai dimuat dan memutarnya kembali setelah hidrasi selesai.
45. **Exhaustiveness Checking**: Teknik TypeScript (`never`) untuk menjamin seluruh kasus pada *Discriminated Union* telah ditangani di `switch/case`.

### F
46. **Facade Pattern**: Pola desain yang menyembunyikan kerumitan interaksi multi-store dan multi-API di balik satu antarmuka bersih untuk komponen UI.
47. **Fiber (React Fiber)**: Arsitektur internal mesin rekonsiliasi React yang memecah proses render menjadi unit kerja yang dapat dijeda dan diprioritaskan.
48. **Finite State Machine (FSM)**: Model komputasi di mana sistem hanya bisa berada pada satu status eksplisit pada satu waktu, mencegah *impossible states*.
49. **Focus Trap**: Mekanisme aksesibilitas yang menahan fokus keyboard `Tab` agar tetap berputar di dalam modal dialog yang terbuka hingga ditutup.
50. **FSD (Feature-Sliced Design)**: Metodologi arsitektur folder frontend berlapis (`app → pages → widgets → features → entities → shared`) dengan arah ketergantungan searah.

### H
51. **Headless UI**: Komponen yang menyediakan logika interaksi, state, dan aksesibilitas penuh tanpa menyertakan opini gaya CSS visual (mis. Radix UI, Angular CDK).
52. **HMR (Hot Module Replacement)**: Memperbarui modul yang diedit secara langsung di browser saat development tanpa reload halaman dan tanpa menghilangkan state.
53. **Hot Observable**: Observable yang memancarkan event secara independen dari subscriber dan membagikannya ke banyak pendengar (mis. `Subject`, `fromEvent`).
54. **HttpOnly Cookie**: Cookie yang ditandai tidak dapat dibaca oleh `document.cookie` di JavaScript, melindunginya dari pencurian via XSS.
55. **Hydration**: Proses di mana JavaScript di browser melekatkan event listener dan state reaktif pada HTML statis yang sebelumnya dirender oleh server (SSR).
56. **Hydration Mismatch**: Kondisi error ketika DOM HTML hasil render SSR di server berbeda dari struktur DOM yang dihasilkan saat eksekusi awal di client (mis. memakai `Date.now()` atau `Math.random()` saat render).

### I
57. **Idempotency Key**: Token unik (UUID) pada request mutasi (mis. pembayaran) agar backend menjamin eksekusi hanya terjadi 1x walau request terkirim ulang akibat jaringan putus.
58. **Immutability**: Prinsip tidak mengubah objek/array secara langsung di memori, melainkan menciptakan salinan baru untuk perubahan agar deteksi referensi `O(1)` bekerja akurat.
59. **Incremental Hydration**: Fitur seperti `@defer (hydrate on ...)` di Angular v19+ (*Developer Preview*, stabil di v20+) yang menunda pengunduhan dan hidrasi JS komponen non-kritis hingga terlihat atau disentuh pengguna.
60. **IndexedDB**: Basis data NoSQL asinkron berkapasitas besar di browser untuk menyimpan data terstruktur dan blob file dalam aplikasi *Offline-First*.
61. **InjectionToken**: Kunci DI bertipe aman di Angular untuk menyuntikkan nilai konfigurasi atau implementasi antarmuka (interface) non-class.
62. **INP (Interaction to Next Paint)**: Metrik Core Web Vitals yang mengukur responsivitas UI dari saat pengguna mengklik/mengetik hingga frame visual berikutnya tergambar (target ≤ 200ms).
63. **IoC (Inversion of Control)**: Prinsip desain di mana alur kontrol diserahkan kepada framework atau komponen pemanggil (*slots*, *callbacks*, *DI*).
64. **ISR (Incremental Static Regeneration)**: Pola rendering di mana halaman statis di-cache di CDN dan diperbarui ulang di background berdasarkan TTL atau *on-demand tag*.

### L
65. **Layout / Reflow**: Tahap Browser Rendering Pipeline yang menghitung ulang geometri dan posisi elemen di layar; paling mahal bila terpicu berulang (*Layout Thrashing*).
66. **LCP (Largest Contentful Paint)**: Metrik Core Web Vitals yang mengukur waktu elemen konten terbesar di atas lipatan (*above-the-fold*) selesai ditampilkan (target ≤ 2.5s).
67. **LinkedSignal**: Signal writable Angular v19+ yang otomatis menghitung ulang nilainya saat source signal berubah, namun tetap dapat ditimpa secara manual.

### M
68. **Macrotask / Task Queue**: Antrean tugas asinkron seperti `setTimeout`, `setInterval`, dan I/O event yang dijalankan satu per satu di setiap siklus Event Loop.
69. **Memoization**: Teknik menyimpan hasil kalkulasi mahal atau hasil render agar tidak dihitung ulang selama input/dependensi tidak berubah.
70. **Micro-Frontends (MFE)**: Gaya arsitektur memecah satu aplikasi web menjadi sub-aplikasi independen yang dikelola dan di-deploy secara otonom oleh tim berbeda.
71. **Microtask Queue**: Antrean prioritas tinggi (`Promise.then`, `await`, `queueMicrotask`) yang dikuras **sampai habis** setiap kali Call Stack kosong sebelum Render Frame berjalan.
72. **Module Federation / Native Federation**: Teknik memuat modul terkompilasi dari aplikasi remote secara dinamis di runtime (`remoteEntry.js`/`mf-manifest.json` pada Module Federation, atau `remoteEntry.json` Import Maps pada Native Federation) sambil berbagi dependensi singleton.
73. **MSW (Mock Service Worker)**: Library pengujian yang mencegat request HTTP pada level jaringan (Service Worker di browser / `@mswjs/interceptors` di Node.js) agar kode aplikasi diuji dengan alur nyata.

### N
74. **NgRx SignalStore**: Library manajemen state modern Angular berbasis Signals yang komposisional (`withState`, `withComputed`, `withMethods`) tanpa boilerplate Action/Reducer klasik.
75. **NgZone / Zone.js**: Library monkey-patching API asinkron browser yang dulu dipakai Angular klasik untuk memicu change detection global secara otomatis; mulai ditinggalkan pada mode Zoneless.
76. **Non-Destructive Hydration**: Kemampuan framework menghubungkan JS client ke DOM SSR yang sudah ada tanpa menghapus dan menggambar ulang elemen DOM dari nol.

### O
77. **OpenTelemetry (OTel)**: Standar terbuka observabilitas untuk mengumpulkan *traces*, *metrics*, dan *logs* lintas browser dan backend melalui header `traceparent`.
78. **Optimistic Update**: Memperbarui UI seketika saat pengguna melakukan aksi sebelum respons server kembali, disertai mekanisme rollback bila server menolak.

### P
79. **Partial Prerendering (PPR)**: Strategi Next.js yang menggabungkan shell HTML statis ultra-cepat dari CDN/Edge dengan potongan konten dinamis yang dialirkan via `Suspense` dalam satu HTTP response.
80. **Phantom Dependency**: Mengimpor paket yang tidak tertulis di `package.json` proyek sendiri karena kebetulan ter-hoist di `node_modules` (dicegah oleh `pnpm`).
81. **PKCE (Proof Key for Code Exchange)**: Ekstensi keamanan wajib pada OAuth 2.0 Authorization Code Flow untuk mencegah pencurian kode otorisasi oleh klien publik/browser.
82. **Pure Function**: Fungsi deterministik tanpa efek samping; input sama selalu menghasilkan output sama.

### R
83. **Race Condition**: Bug ketika dua operasi asinkron berjalan paralel dan respons yang lebih lambat tiba belakangan lalu menimpa hasil operasi yang lebih baru.
84. **RBAC (Role-Based Access Control)**: Kontrol hak akses berdasarkan peran statis pengguna (`ADMIN`, `CHECKER`, `MAKER`).
85. **React Compiler**: Compiler build-time React yang otomatis melakukan memoization komponen dan hook agar developer tidak perlu menulis `useMemo`/`useCallback` manual secara berlebihan.
86. **Reconciliation**: Proses React membandingkan pohon Virtual DOM baru dengan pohon sebelumnya (Fiber) untuk menghitung perubahan DOM minimal.
87. **Referential Equality**: Membandingkan dua objek dengan `===` atau `Object.is` berdasarkan kesamaan alamat memori, bukan isi properti terdalamnya.
88. **RSC (React Server Components)**: Komponen React yang dieksekusi hanya di server dan mengirim representasi UI tanpa mengirimkan kode JS komponen tersebut ke browser.
89. **RxJS Flattening Operators**: Operator (`switchMap`, `exhaustMap`, `concatMap`, `mergeMap`) yang meratakan Observable di dalam Observable (*higher-order observable*) dengan strategi pembatalan/antrean spesifik.

### S
90. **Same-Origin Policy (SOP)**: Kebijakan dasar browser yang membatasi interaksi antar dokumen atau script dari origin (scheme+host+port) berbeda.
91. **Server Actions**: Fitur **React 19** (`"use server"`) yang populer lewat Next.js App Router untuk mengeksekusi mutasi server dari form/event client. Karena diekspos sebagai endpoint HTTP POST publik, setiap Server Action **wajib** memvalidasi ulang sesi autentikasi, otorisasi, dan skema input di dalamnya.
92. **Server-Sent Events (SSE)**: Protokol streaming searah berbasis HTTP (`text/event-stream`) dari server ke browser dengan auto-reconnect bawaan lewat `EventSource` atau `fetch` `ReadableStream`.
93. **Service Worker**: Script latar belakang browser (berjalan di thread terpisah dari UI) yang mengintersep jaringan untuk caching PWA, mode offline, dan notifikasi push.
94. **Signal**: Primitif reaktif yang menyimpan nilai dan melacak konsumennya (`computed`, `effect`, template `LView`) secara otomatis saat nilai dibaca.
95. **Single-Flight Queue**: Pola memastikan hanya satu panggilan refresh token (atau fetch identik) yang berjalan pada satu waktu sementara pemanggil paralel lain menunggu hasil yang sama.
96. **SSR (Server-Side Rendering)**: Merender komponen frontend di server menjadi HTML lengkap sebelum dikirim ke browser untuk meningkatkan LCP awal dan SEO.
97. **Stale Closure**: Bug ketika fungsi callback menangkap variabel state dari siklus render lama dan tidak melihat nilai terbarunya.
98. **Standalone Component**: Arsitektur komponen Angular modern (default sejak v19+) yang mendeklarasikan dependensinya langsung di properti `imports` tanpa membutuhkan `NgModule`.
99. **Strangler Fig Pattern**: Strategi migrasi sistem legacy secara bertahap fitur-demi-fitur di balik proxy/shell tanpa menghentikan operasional bisnis.
100. **Streaming SSR / Suspense**: Teknik mengirim HTML halaman dari server secara bertahap (*chunked transfer*) menggunakan `<Suspense>` (React/Next.js) agar bagian penting tampil instan selagi data lambat menyusul.
101. **Structural Sharing**: Teknik menyalin struktur data immutable di mana cabang yang tidak berubah tetap memakai referensi memori lama.

### T
102. **TanStack Query**: Library manajemen *server state* deklaratif (caching, deduplikasi request, background refetch, & optimistic rollback) yang tersedia untuk React maupun Angular.
103. **Throttle**: Membatasi eksekusi fungsi agar terpanggil maksimal satu kali dalam setiap interval waktu tetap (mis. event scroll/resize), berbeda dari *Debounce* yang menunggu jeda berhenti.
104. **TransferState**: Mekanisme Angular SSR (`makeStateKey` / `withHttpTransferCacheOptions`) untuk menyematkan respons HTTP hasil render server ke HTML agar browser tidak menembak API yang sama dua kali saat hidrasi.
105. **Tree-Shaking**: Penghapusan kode ekspor yang tidak terpakai oleh bundler saat production build berdasarkan analisis statis ES Modules.
106. **Trusted Types**: Kebijakan keamanan browser melalui CSP (`require-trusted-types-for 'script'`) yang memblokir penyisipan string HTML mentah berbahaya ke DOM sink seperti `innerHTML`.
107. **TTFB (Time to First Byte)**: Waktu antara browser mengirim permintaan HTTP hingga menerima byte pertama respons HTML/API dari server atau Edge CDN.

### V
108. **ViewEncapsulation**: Fitur Angular (`Emulated`, `None`, `ShadowDom`) yang mengisolasi aturan CSS agar tidak bocor ke komponen lain.
109. **Virtualization (Windowing)**: Teknik performa yang hanya merender node DOM item yang terlihat di layar viewport dari ribuan baris data.

### W
110. **Web Worker**: Thread JavaScript latar belakang browser untuk menjalankan komputasi berat (parsing CSV/filtering 20.000 baris) tanpa memblokir *main thread* UI.
111. **WebSocket**: Protokol komunikasi dua arah (*full-duplex*) persisten di atas satu koneksi TCP/TLS untuk pembaruan real-time frekuensi tinggi.

### X
112. **XSS (Cross-Site Scripting)**: Celah keamanan injeksi script berbahaya ke browser korban melalui input tidak tersanitasi atau injeksi DOM yang tidak aman.

### Z
113. **Zoneless**: Mode eksekusi Angular modern (*experimental* di v19, stabil menjadi default/opsi utama di v20+) yang menghilangkan `Zone.js` dengan mengandalkan Signals & penjadwalan lokal untuk change detection lebih ringan dan stack trace lebih bersih.
114. **Zustand**: Library manajemen *client state* React yang minimalis berbasis hook dan selector atomik (`useShallow`) tanpa boilerplate Provider wajib.

---

## Bagian D: Checklist Code Review Harian (React 19+ & Angular v19+)

Gunakan 8 poin pemeriksaan kilat ini setiap kali meninjau Pull Request rekan tim:

1. **Zero Derived-State Effect**: Apakah ada `useEffect` (React) atau `effect()` (Angular) yang sebenarnya hanya menghitung nilai turunan dan seharusnya ditulis langsung saat render atau dengan `computed()`?
2. **Cleanup & Race Condition**: Apakah setiap `fetch`/`subscribe`/`addEventListener`/`setInterval` memiliki `AbortController`, `takeUntilDestroyed()`, `switchMap`, atau cleanup return?
3. **Mutasi Aman**: Apakah aksi pembayaran/simpan sudah dilindungi oleh `exhaustMap` / `isPending` lock dan `Idempotency-Key`?
4. **Identitas List**: Apakah `key` (React) dan `@for (...; track ...)` (Angular) menggunakan ID unik stabil, bukan index array pada list dinamis?
5. **Type Safety Ketat**: Apakah ada penggunaan `any`, type assertion `as` tanpa type guard/Zod, atau `form.value` padahal `form.getRawValue()` yang dibutuhkan?
6. **Keamanan & Sanitasi**: Apakah tidak ada token/secret sensitif di `localStorage` atau `VITE_*`/`environment.ts`, dan HTML eksternal sudah disanitasi?
7. **Aksesibilitas Dasar**: Apakah tombol interaktif memakai `<button type="button">` (bukan `<div>`), form error terhubung dengan `aria-invalid`/`aria-describedby`, dan modal memiliki Focus Trap?
8. **Boundary & Bundle**: Apakah tidak ada impor internal lintas fitur yang menembus file Public API `index.ts` atau mengimpor library raksasa ke initial bundle tanpa lazy loading?

---

[Daftar Isi](../README.md) | [← Bab 23: Panduan Solusi & Code Review Labs](./23-panduan-solusi-dan-review-labs.md) | [Bab Berikutnya: Bank Pertanyaan Interview & Design Review →](./25-bank-pertanyaan-interview-dan-design-review.md)
