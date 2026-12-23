# Modul 09 · Integrasi API, Caching & Anti-Corruption Layer

> **Track:** Angular (TypeScript 6 · Signals/Zoneless) · **Bagian II:** State, data & UI · **Level:** Menengah · **Estimasi:** ±5 jam  
> **Prasyarat:** Menguasai Angular Signals, DI `inject()`, dan SignalStore (Modul 01–08).

Modul ini membahas komunikasi HTTP modern di Angular 22 memakai `HttpClient` dengan `FetchBackend` (`withFetch()`), functional `HttpInterceptorFn` untuk standardisasi error [Problem Details](../../../05-lampiran/glosarium.md#problem-details) RFC 9457, data fetching deklaratif berbasis [Signal](../../../05-lampiran/glosarium.md#signal) (`resource()`, `rxResource()`, `httpResource()`), serta [Anti-corruption layer](../../../05-lampiran/glosarium.md#acl) (ACL) yang melindungi domain FinCore Portal dari bentuk DTO core banking.

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Mengonfigurasi `provideHttpClient(withFetch(), withInterceptors([...]))` di Angular 22 [Zoneless](../../../05-lampiran/glosarium.md#zoneless) serta menyusun rangkaian functional `HttpInterceptorFn` yang modular, berurutan jelas, dan mudah diuji.
2. Menormalkan beragam payload error HTTP (JSON RFC 9457, teks mentah gateway, maupun kegagalan jaringan) menjadi kontrak `FinCoreProblemDetails` yang konsisten di seluruh aplikasi.
3. Memilih dan mengimplementasikan `resource()`, `rxResource()` (dengan properti `stream`), serta `httpResource()` untuk data fetching reaktif berbasis Signal yang otomatis membatalkan request usang tanpa boilerplate `subscribe()` manual.
4. Membangun layanan [Anti-corruption layer](../../../05-lampiran/glosarium.md#acl) yang memvalidasi dan memetakan DTO backend core banking (`cif_no`, `nik_raw`, `balance_idr`, `business_date_utc`) ke model domain FinCore (`BR-02`, `BR-04`, `BR-05`).
5. Merancang kebijakan retry selektif dan cache in-memory berbasis [Query key factory](../../../05-lampiran/glosarium.md#query-key-factory) per CIF dengan invalidasi deterministik yang aman terhadap operasi mutasi non-idempoten.
6. Menguji interceptor, ACL mapper, dan komponen berbasis `httpResource()` menggunakan `provideHttpClientTesting()` dan `HttpTestingController` di Vitest 5, sekaligus membaca pola legacy berbasis class `HttpInterceptor` dan `XMLHttpRequest`.

## Konsep

### Masalah yang diselesaikan

Dalam aplikasi operasional perbankan seperti FinCore Portal, lapisan komunikasi HTTP adalah titik paling rapuh sekaligus paling sering berubah. Backend core banking umumnya mengekspos kontrak lama: properti `snake_case`, timestamp UTC mentah, format error berbeda antar layanan, hingga NIK 16 digit yang dikirim terbuka. Jika komponen UI langsung membaca field DTO di template, perubahan satu nama field akan memecahkan puluhan komponen sekaligus.

Masalah kedua datang dari siklus hidup request asinkron. Saat teller mengetik atau berpindah nasabah CIF dengan cepat, pemanggilan `this.http.get(...).subscribe()` manual tanpa pembatalan otomatis memungkinkan respons `CIF-001` yang datang terlambat menimpa `CIF-002` ([Race condition](../../../05-lampiran/glosarium.md#race-condition)). Tanpa kontrak error seragam, setiap fitur juga menulis cabang `if/else` berbeda untuk menebak payload error yang gagal ketika gateway mengirim teks `502 Bad Gateway`.

Masalah ketiga menyangkut keandalan jaringan dan kepatuhan regulasi. Di kantor cabang dengan koneksi tidak stabil, kebijakan retry ceroboh dapat menggandakan pengiriman persetujuan maker-checker (`BR-01`) atau koreksi saldo. Sementara itu, cache tanpa batas atau tanpa invalidasi disiplin berisiko menampilkan saldo basi dan melanggar prinsip minimalisasi data [UU PDP](../../../05-lampiran/glosarium.md#uu-pdp) (`BR-04`). Modul ini menyelesaikannya lewat empat lapis: transport `FetchBackend`, pipeline `HttpInterceptorFn`, resource berbasis Signal, dan Anti-Corruption Layer.

### Arsitektur HttpClient, FetchBackend, dan Functional HttpInterceptorFn

Secara historis, `HttpClient` Angular menggunakan `XMLHttpRequest` sebagai backend jaringan default. `XMLHttpRequest` sudah matang, tetapi memiliki keterbatasan penting di arsitektur web modern: tidak mendukung streaming respons modern secara alami, tidak ideal untuk runtime server-side rendering (SSR) tanpa polyfill tambahan, dan memiliki perilaku berbeda dibanding standar Web Fetch API. Karena itu, Angular 22 merekomendasikan `withFetch()` di dalam `provideHttpClient()` agar `HttpClient` berjalan di atas `FetchBackend`.

Keunggulan `FetchBackend` bukan sekadar mengikuti standar browser. Di mode hybrid SSR (`@angular/ssr`) maupun Zoneless, `FetchBackend` menyatu dengan `fetch()`, mendukung pembatalan `AbortSignal` secara natural, dan kompatibel dengan transfer cache HTTP server-ke-client (`TransferState`). Trade-off utamanya adalah ketiadaan event progres upload (`reportProgress: true`) seperti di `XMLHttpRequest`. Untuk FinCore Portal yang mayoritas bertukar JSON, `withFetch()` adalah default terbaik; khusus fitur upload dokumen KYC besar yang membutuhkan bar progres byte, Anda dapat mengevaluasi upload chunked terpisah.

Di atas backend jaringan tersebut, Angular modern menggantikan class `HttpInterceptor` dengan fungsi murni bertipe `HttpInterceptorFn`. Kenapa perubahan ini signifikan? Sebelumnya, setiap interceptor membutuhkan class `@Injectable()`, implementasi interface, serta registrasi multi-provider lewat token `HTTP_INTERCEPTORS` di dalam `NgModule` atau array providers yang rawan salah urutan. Dengan `withInterceptors([fnA, fnB])`, urutan eksekusi terlihat eksplisit seperti middleware pipeline: request berjalan dari kiri ke kanan (`fnA` → `fnB` → backend), sedangkan respons maupun error merambat balik dari kanan ke kiri (backend → `fnB` → `fnA` → subscriber).

```mermaid
flowchart LR
    C["Komponen atau Resource (Signal)"] --> I1["fincoreCorrelationInterceptor (X-FinCore-Channel)"]
    I1 --> I2["rfc9457ErrorInterceptor (catchError normalizer)"]
    I2 --> B["FetchBackend (withFetch)"]
    B --> API["API Gateway (*.fincore.test)"]
    API --> B
    B --> I2
    I2 --> I1
    I1 --> ACL["CustomerAclService (DTO ke Domain)"]
    ACL --> C
```

Sifat immutability pada `HttpRequest` menjaga keamanan pipeline ini. Anda memanggil `req.clone({ setHeaders: ... })` alih-alih memutasi `req.headers`, sehingga request yang di-retry tidak tercemar state percobaan sebelumnya. Karena `HttpInterceptorFn` berjalan di dalam injection context, Anda tetap dapat memanggil `inject()` untuk membaca konfigurasi runtime atau token korelasi OpenTelemetry (`traceparent`).

Urutan array `withInterceptors([...])` menentukan perilaku runtime. Pada `kode/`, `fincoreCorrelationInterceptor` dipasang sebelum `rfc9457ErrorInterceptor` agar header `X-FinCore-Channel: BRANCH-WEB` selalu terpasang sebelum respons gagal melewati `catchError`. Jika kelak Anda menambahkan `retryInterceptor`, posisikan di dalam `rfc9457ErrorInterceptor` supaya ia tetap membaca `HttpErrorResponse.status` asli sebelum dinormalkan menjadi `FinCoreProblemDetails`.

### Standardisasi error dengan RFC 9457 Problem Details

Salah satu sumber bug paling mahal dalam pengembangan frontend enterprise adalah format respons error yang tidak konsisten. Layanan CIF mengembalikan `{ "message": "not found" }`, layanan jurnal mengirim `{ "error_code": "E-402", "reason": "saldo kurang" }`, sedangkan reverse proxy Nginx saat server core banking restart mengembalikan halaman HTML `502 Bad Gateway`. Tanpa kontrak error standar, setiap tim fitur menebak-nebak bentuk payload gagal, pesan yang muncul ke teller menjadi ambigu, dan nomor referensi untuk tim support sering hilang.

RFC 9457 (**Problem Details for HTTP APIs**, penerus RFC 7807) menyelesaikan masalah tersebut lewat skema JSON standar dengan tipe media `application/problem+json`. Lima field inti yang menjadi kontrak bersama antara frontend dan backend adalah:

- `type`: URI identifier kategori error yang stabil (contoh: `https://api.fincore.test/errors/limit-exceeded`) agar kode UI dapat memetakan perlakuan khusus tanpa mengandalkan string pesan manusia.
- `title`: ringkasan singkat yang tidak berubah untuk kategori masalah yang sama (contoh: `Limit Transaksi Harian Terlampaui`).
- `status`: kode status HTTP numerik (contoh: `404`, `422`, `503`).
- `detail`: penjelasan spesifik untuk kejadian error kali ini (contoh: `Nominal melebihi batas harian cabang Rp 50.000.000`).
- `traceId` (atau `instance` pada spesifikasi dasar): field ekstensi yang sangat berharga di perbankan agar teller dapat membacakan ID pelacakan saat membuka tiket insiden, dan tim backend bisa mencocokkannya ke log OpenTelemetry dalam hitungan detik.

Dalam `normalizeRfc9457Error`, semua payload masuk diperlakukan sebagai `unknown` (bukan `any`). Kita memverifikasi `typeof body === 'object' && body !== null`, memeriksa tipe setiap field secara eksplisit, lalu memberi fallback aman bila gateway mengirim teks mentah atau jaringan putus (`status: 0`). Dengan demikian komponen selalu menerima `FinCoreProblemDetails` yang ketat di bawah TypeScript strict.

Trade-off normalisasi ini perlu disadari sejak awal: begitu `HttpErrorResponse` diubah menjadi objek plain `FinCoreProblemDetails`, kode hilir tidak lagi melihat header HTTP mentah seperti `Retry-After` pada status `429`. Letakkan logika yang membutuhkan header asli di sisi dalam `rfc9457ErrorInterceptor`, atau simpan nilainya ke field ekstensi `FinCoreProblemDetails`.

### Data fetching deklaratif berbasis Signal: resource(), rxResource(), dan httpResource()

Pada Angular klasik, mengambil data API yang bergantung pada parameter reaktif (misalnya `cifId`) biasanya memaksa developer menggabungkan `Subject`, `switchMap`, `catchError`, flag `isLoading`, dan state `error` di dalam service atau komponen. Pola tersebut sangat rentan terhadap lupa membersihkan subscription, state loading yang tidak sinkron dengan error lama, atau ketidakkonsistenan di mode Zoneless karena developer lupa memicu `markForCheck()`.

Angular 22 menghadirkan arsitektur data fetching deklaratif melalui tiga primitif berbasis Signal: `resource()`, `rxResource()`, dan `httpResource()`. Ketiganya memiliki mental model yang sama: Anda mendeklarasikan **sumber parameter reaktif** dan **fungsi loader/request**, lalu Angular mengelola seluruh siklus hidup asinkronnya secara otomatis—termasuk membatalkan request yang sedang berjalan ketika nilai parameter Signal berubah di tengah jalan.

| Primitif | Sumber impor | Mekanisme transport | Kapan dipakai di FinCore Portal |
|---|---|---|---|
| `httpResource()` | `@angular/common/http` | Terintegrasi `HttpClient` (otomatis melewati `FetchBackend` & `HttpInterceptorFn`) | Kasus utama `GET` JSON/teks/blob deklaratif yang mendukung fungsi `parse` dan `defaultValue` |
| `rxResource()` | `@angular/core/rxjs-interop` | Berbasis RxJS `Observable` via properti `stream` | Ketika Anda membutuhkan komposisi operator RxJS seperti `retry`, `debounceTime`, `forkJoin`, atau menggabungkan beberapa stream |
| `resource()` | `@angular/core` | Berbasis `Promise` asinkron via `loader: async ({ params, abortSignal }) => ...` | Integrasi SDK eksternal berbasis Promise, IndexedDB, Web Crypto, atau `fetch()` langsung di luar pipeline `HttpClient` |

Perhatikan cara kerja pembatalan otomatis (cancellation) di ketiganya. Saat `activeCif` berubah dari `'CIF-001'` ke `'CIF-002'`, Signal parameter di dalam `httpResource` atau `rxResource` ikut berubah. Sebelum memulai request baru untuk `'CIF-002'`, Angular otomatis membatalkan request `'CIF-001'`—untuk `httpResource` dan `rxResource`, subscription Observable sebelumnya di-unsubscribe sehingga `FetchBackend` meng-abort koneksi HTTP; untuk `resource()`, parameter `abortSignal` langsung masuk ke status aborted. Hasilnya, risiko [Race condition](../../../05-lampiran/glosarium.md#race-condition) tereliminasi secara struktural tanpa satu baris `takeUntilDestroyed` pun di komponen.

State yang diekspos oleh ketiga resource tersebut juga mengikuti model state machine eksplisit melalui Signal read-only:

- `status()` memancarkan status siklus hidup (`'idle'`, `'loading'`, `'reloading'`, `'resolved'`, `'error'`, `'local'`).
- `isLoading()` bernilai `true` baik saat pemuatan awal (`loading`) maupun penyegaran ulang (`reloading`).
- `hasValue()` berfungsi sebagai type guard aman sebelum memanggil `value()`, sangat penting di mode strict TypeScript 6 (`strictTemplates: true`) agar tidak memicu runtime error saat resource sedang dalam keadaan `error` atau belum memiliki data.
- `error()` berisi nilai error yang dilempar interceptor atau fungsi `parse` (misalnya `FinCoreProblemDetails` atau `Error` validasi `BR-02`).
- `reload()` memaksa eksekusi ulang request saat ini tanpa harus mengubah nilai parameter Signal.

Pada aplikasi Angular 22 [Zoneless](../../../05-lampiran/glosarium.md#zoneless) dengan `OnPush`, seluruh Signal dari `httpResource()` terintegrasi langsung dengan reactive graph Angular. Begitu respons HTTP selesai di-parse menjadi objek `FinCoreCustomerDomain`, hanya view komponen yang membaca `customerResource.value()`, `isLoading()`, atau `error()` yang dijadwalkan untuk di-render ulang—tanpa `Zone.js` yang memindai seluruh pohon komponen dari root.

### Caching, deduplikasi, invalidasi, dan query key factory

Tidak semua data di portal operasional boleh di-fetch ulang setiap kali teller berpindah tab, tetapi tidak semua data pula boleh disimpan terlalu lama di browser. Kunci desain caching di aplikasi perbankan adalah memisahkan tiga lapisan cache dan memahami konsekuensi konsistensi masing-masing.

Lapisan pertama adalah **cache HTTP browser/CDN** yang dikendalikan oleh header respons server: [Cache-Control](../../../05-lampiran/glosarium.md#cache-control) dan [ETag](../../../05-lampiran/glosarium.md#etag). Data referensi yang jarang berubah seperti daftar kode cabang atau daftar bank kliring dapat memakai `Cache-Control: private, max-age=300` atau validasi bersyarat `ETag` (`304 Not Modified`). Sebaliknya, endpoint yang mengandung saldo real-time atau PII sensitif (`BR-04`) wajib mengembalikan `Cache-Control: no-store` agar payload tidak tertinggal di disk cache browser pada komputer cabang yang dipakai bergantian antar shift.

Lapisan kedua adalah **cache transfer SSR (`TransferState`)**. Jika FinCore Portal suatu hari mengaktifkan `@angular/ssr` untuk mempercepat initial load halaman ringkasan, `withHttpTransferCacheOptions()` akan menyematkan respons `GET` dari server ke dalam HTML sehingga browser tidak menembak endpoint API yang sama dua kali ketika proses hydration berlangsung.

Lapisan ketiga adalah **in-memory client cache aplikasi** yang berada di memori RAM tab browser selama sesi aktif. Primitif `httpResource()` sendiri sengaja dirancang ringan dan tidak menyertakan global query cache otomatis seperti TanStack Query; ia hanya memegang state satu instance resource selama lifecycle injector tempat ia dibuat. Bila banyak komponen dalam satu portal membutuhkan profil `CIF-001` secara bersamaan atau Anda ingin menghindari flicker saat user bolak-balik antara halaman detail dan halaman histori, Anda dapat membangun cache store tipis berbasis `Map<string, T>` (seperti pada Latihan 4) atau memakai adapter resmi seperti `@tanstack/angular-query-experimental` ketika kebutuhan sinkronisasi lintas tab dan `staleTime`/`gcTime` semakin kompleks.

Untuk mencegah tabrakan kunci dan typo saat melakukan invalidasi, gunakan pola [Query key factory](../../../05-lampiran/glosarium.md#query-key-factory). Di Latihan 4, kunci cache dinormalisasi dengan fungsi deterministik `fincoreKeys.cifDetail(' cif-01 ')` menjadi `'fincore:cif:CIF-01'`. Kenapa normalisasi `trim().toUpperCase()` penting? Karena jika satu komponen menyimpan cache dengan `'cif-01'` sementara komponen mutasi melakukan invalidasi menggunakan `'CIF-01'`, maka data saldo lama tidak akan pernah terhapus dan teller akan melihat nominal usang setelah persetujuan maker-checker (`BR-01`) selesai. Dengan satu factory kunci terpusat, pembacaan, penulisan, dan invalidasi selalu merujuk ke alamat cache yang persis sama.

### Kebijakan retry selektif dan idempotency

Ketika koneksi cabang terputus sebentar atau layanan backend core banking mengalami lonjakan beban singkat, godaan terbesar adalah memasang `retry(3)` secara global di interceptor. Ini adalah resep klasik insiden perbankan. Mengulang request `GET` profil nasabah umumnya aman karena operasi `GET` bersifat idempoten (membaca ulang tidak mengubah saldo). Namun mengulang `POST /api/v1/transfers` atau `POST /api/v1/approvals` saat timeout terjadi bisa menyebabkan nasabah terdebet dua kali atau entri jurnal ganda terbentuk jika server sebenarnya sudah memproses request pertama tetapi responsnya terputus di tengah jalan.

Oleh sebab itu, kebijakan retry di FinCore Portal wajib mengikuti dua aturan ketat seperti yang dimodelkan pada Latihan 3 (`shouldRetryHttpStatus`):

1. **Filter berdasarkan method HTTP:** hanya izinkan retry otomatis untuk method idempoten seperti `GET` atau `PUT` (dengan kehati-hatian pada kontrak backend), dan tolak otomatis retry untuk `POST`. Jika Anda tetap membutuhkan ketahanan jaringan untuk mutasi `POST`, gunakan mekanisme retry eksplisit oleh pengguna dengan menyertakan header [Idempotency key](../../../05-lampiran/glosarium.md#idempotency-key) unik (`Idempotency-Key: <uuid>`) sesuai aturan bisnis `BR-03`.
2. **Filter berdasarkan kode status HTTP:** hanya ulang kegagalan sementara (transient) seperti `429 Too Many Requests` (rate limiting) dan `503 Service Unavailable` (maintenance singkat atau overload sementara). Jangan pernah me-retry error klien permanen seperti `400 Bad Request`, `401 Unauthorized`, `403 Forbidden`, `404 Not Found`, atau `422 Unprocessable Entity`, karena mengulang request yang sama hanya akan membuang kuota API dan memperlambat umpan balik error ke pengguna.

Di lingkungan production dengan ribuan teller yang membuka portal bersamaan saat pagi hari, tambahkan pula jeda [Exponential backoff & Jitter](../../../05-lampiran/glosarium.md#exponential-backoff) di antara percobaan ulang (serta hormati header `Retry-After` dari server bila tersedia) agar percobaan ulang klien tidak menciptakan gelombang lonjakan trafik serentak (*thundering herd*) ke API gateway `api.fincore.test`.

### Anti-Corruption Layer (ACL) sebagai benteng domain

Istilah **Anti-Corruption Layer (ACL)** berasal dari Domain-Driven Design (DDD). Tujuannya sederhana namun sangat berdampak: menciptakan perbatasan tegas di antara model eksternal yang tidak sepenuhnya Anda kendalikan (DTO core banking, ERP vendor, atau sistem pembayaran) dan model domain internal yang bersih, terketik ketat, dan sesuai aturan bisnis aplikasi frontend Anda.

```mermaid
flowchart LR
    DTO["CoreBankingCustomerDto (cif_no, nik_raw, balance_idr, business_date_utc)"] --> V["Validasi Invariant BR-02 (Number.isInteger)"]
    V --> M["Masking PII BR-04 (maskNikBr04)"]
    M --> TZ["Konversi Zona Waktu BR-05 (Asia/Jakarta)"]
    TZ --> DOM["FinCoreCustomerDomain (cif, fullName, maskedNik, balanceIdr, businessDateWib)"]
```

Perhatikan empat manfaat nyata yang langsung kita peroleh dari `mapCustomerDtoToDomain` di FinCore Portal:

- **Perubahan skema terisolasi di satu titik:** jika enam bulan mendatang tim core banking mengganti `cif_no` menjadi `customer_number` atau `full_name` menjadi `display_name`, Anda cukup memperbarui satu fungsi mapper di `customer-acl.service.ts` dan seluruh template komponen, test UI, serta SignalStore tetap tidak tersentuh.
- **Penegakan invariant finansial (`BR-02`):** daripada membiarkan angka floating-point seperti `1500000.5` menyelinap ke kalkulator koreksi saldo lalu menimbulkan selisih satu rupiah, ACL langsung melempar error tegas ketika `!Number.isInteger(dto.balance_idr)`. Kegagalan cepat (*fail fast*) di batas data jauh lebih mudah dilacak daripada korupsi angka diam-diam di UI.
- **Perlindungan PII sejak lapisan terluar (`BR-04`):** dengan menjalankan `maskNikBr04(dto.nik_raw)` di ACL, objek `FinCoreCustomerDomain` yang beredar di SignalStore dan template komponen **secara struktural tidak lagi memiliki properti `nik_raw`**. Bahkan jika seorang developer baru secara tidak sengaja me-render seluruh objek domain atau mencatatnya ke alat telemetri error, NIK utuh 16 digit tidak ikut bocor.
- **Konsistensi waktu bisnis (`BR-05`):** core banking mengirimkan `business_date_utc` dalam ISO-8601 UTC (`2026-12-16T02:00:00Z`). Dengan `Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' })`, ACL langsung mengubahnya ke format tanggal lokal kanonik cabang WIB (`YYYY-MM-DD`, sehingga transaksi pukul `18:00Z` yang sudah masuk ke hari berikutnya di Jakarta tampil tepat tanggal bisnisnya). Pada cabang WITA atau WIT, parameter zona waktu cabang dapat disuntikkan ke mapper dari konfigurasi sesi.

### Legacy Bridge Note

Jika Anda masuk ke proyek Angular enterprise versi lama (v14–v16) atau kode migrasi bertahap, Anda akan sering menjumpai pola berikut:

1. **Class-based `HttpInterceptor` dengan `HTTP_INTERCEPTORS`:** interceptor ditulis sebagai class `@Injectable()` yang mengimplementasikan interface `HttpInterceptor` dan di-register lewat `{ provide: HTTP_INTERCEPTORS, useClass: AuthInterceptor, multi: true }` di dalam `NgModule`. Backend HTTP default-nya masih `XMLHttpRequest`, bukan `FetchBackend`.
2. **`BehaviorSubject` dan `subscribe()` manual di service/komponen:** service menyimpan `private customerSubject = new BehaviorSubject<CustomerDto | null>(null)` lalu komponen memanggil `this.customerService.load(id)` yang menjalankan `this.http.get(...).subscribe(...)` dan menaruh error lewat `pipe(catchError(...))` berulang-ulang di setiap fitur.
3. **NgRx Store klasik (Action/Reducer/Effect) untuk caching sederhana:** untuk sekadar mengambil profil nasabah per CIF, codebase lama sering memiliki lima file terpisah (`actions.ts`, `reducer.ts`, `selectors.ts`, `effects.ts`, `facade.ts`) hanya untuk melacak `loading`, `data`, dan `error`.
4. **Zone.js dan `ChangeDetectionStrategy.Default`:** respons `HttpClient` mengandalkan monkey-patching `Zone.js` untuk memicu pemeriksaan ulang seluruh pohon komponen secara otomatis setelah callback XHR selesai.

Strategi migrasi bertahap ke Angular 22 sangat aman dilakukan tanpa menghentikan pengembangan fitur baru:

- Langkah awal, ganti bootstrap ke `provideHttpClient(withFetch(), withInterceptorsFromDi())` jika masih ada class interceptor pihak ketiga atau legacy yang belum sempat ditulis ulang. Anda dapat menambahkan functional interceptor baru di `withInterceptors([...])` secara berdampingan.
- Migrasikan satu per satu class interceptor ke `HttpInterceptorFn`, dimulai dari interceptor yang tidak memiliki state internal (seperti penambahan header korelasi dan normalisasi RFC 9457).
- Untuk alur baca data (`GET`) yang sebelumnya memakai `Action` + `Effect` + `BehaviorSubject`, Anda dapat memindahkannya ke `httpResource()` atau `rxResource()` per halaman fitur tanpa perlu memaksa migrasi seluruh modul sekaligus. Selama proses transisi, `toSignal()` dan `rxResource()` menjembatani ekosistem RxJS lama dengan arsitektur Signals Zoneless secara mulus.

## Praktik

Pada bagian ini kita menelusuri implementasi nyata di folder `./kode/` langkah demi langkah. Setiap blok kode diambil langsung dari berkas di proyek pendamping `fincore-m09-http-acl` (Angular 22.3.3, TypeScript 6.0.3 strict dengan `strictTemplates: true`, Vitest 5.1.2).

### Langkah 1 · Konfigurasi bootstrap dengan FetchBackend dan Zoneless

Kita mulai dari `app.config.ts`. Di sinilah kita mengaktifkan mode Zoneless sebagai fondasi aplikasi serta mendaftarkan `HttpClient` dengan `FetchBackend` dan dua functional interceptor yang berjalan berurutan. Perhatikan bahwa tidak ada satu pun impor `HttpClientModule` maupun `Zone.js`.

```ts
// File: src/app/app.config.ts
import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import {
  type ApplicationConfig,
  provideZonelessChangeDetection,
} from '@angular/core';
import {
  fincoreCorrelationInterceptor,
  rfc9457ErrorInterceptor,
} from './core/fincore-http.interceptors';

export const appConfig: ApplicationConfig = {
  providers: [
    provideZonelessChangeDetection(),
    provideHttpClient(
      withFetch(),
      withInterceptors([fincoreCorrelationInterceptor, rfc9457ErrorInterceptor])
    ),
  ],
};
```

Urutan array pada `withInterceptors([fincoreCorrelationInterceptor, rfc9457ErrorInterceptor])` memastikan header korelasi selalu ditambahkan sebelum request keluar melewati pembungkus `catchError` milik `rfc9457ErrorInterceptor`. Dengan memakai `import { type ApplicationConfig }`, kita menjaga kepatuhan terhadap gaya import tipe ketat di TypeScript 6 (`isolatedModules: true`).

### Langkah 2 · Normalisasi error RFC 9457

Berikutnya kita membuat tipe kontrak dan fungsi murni `normalizeRfc9457Error` di `src/app/core/problem-details.ts`. Memisahkan fungsi ini sebagai pure function tanpa ketergantungan pada Angular DI membuatnya sangat cepat dan mudah diuji di unit test terpisah.

```ts
// File: src/app/core/problem-details.ts
export interface FinCoreProblemDetails {
  readonly type: string;
  readonly title: string;
  readonly status: number;
  readonly detail: string;
  readonly traceId?: string;
}

export function normalizeRfc9457Error(
  status: number,
  body: unknown
): FinCoreProblemDetails {
  if (typeof body === 'object' && body !== null) {
    const raw = body as Record<string, unknown>;
    return {
      type: typeof raw['type'] === 'string' ? raw['type'] : 'about:blank',
      title:
        typeof raw['title'] === 'string'
          ? raw['title']
          : 'Kesalahan Layanan FinCore',
      status: typeof raw['status'] === 'number' ? raw['status'] : status,
      detail:
        typeof raw['detail'] === 'string'
          ? raw['detail']
          : 'Permintaan ke layanan core banking gagal diproses.',
      traceId: typeof raw['traceId'] === 'string' ? raw['traceId'] : undefined,
    };
  }
  return {
    type: 'about:blank',
    title: 'Kesalahan Jaringan FinCore',
    status,
    detail: 'Respons server tidak berbentuk RFC 9457 Problem Details.',
  };
}
```

Perhatikan penggunaan akses indeks bracket `raw['type']`, `raw['title']`, dan seterusnya. Itu diwajibkan oleh opsi `noPropertyAccessFromIndexSignature: true` di `tsconfig.json` proyek ini agar setiap pembacaan properti dinamis dari `Record<string, unknown>` eksplisit dan tidak mengaburkan batas tipe. Selain itu, seluruh field ditandai `readonly` untuk mencegah mutasi error object secara tidak sengaja oleh layer UI.

### Langkah 3 · Menyusun functional HttpInterceptorFn

Sekarang kita menghubungkan normalizer tersebut ke pipeline HTTP melalui dua fungsi `HttpInterceptorFn` di `src/app/core/fincore-http.interceptors.ts`.

```ts
// File: src/app/core/fincore-http.interceptors.ts
import { HttpErrorResponse, type HttpInterceptorFn } from '@angular/common/http';
import { catchError, throwError } from 'rxjs';
import { normalizeRfc9457Error } from './problem-details';

export const fincoreCorrelationInterceptor: HttpInterceptorFn = (req, next) => {
  const cloned = req.clone({
    setHeaders: {
      'X-FinCore-Channel': 'BRANCH-WEB',
    },
  });
  return next(cloned);
};

export const rfc9457ErrorInterceptor: HttpInterceptorFn = (req, next) => {
  return next(req).pipe(
    catchError((err: unknown) => {
      if (err instanceof HttpErrorResponse) {
        const problem = normalizeRfc9457Error(err.status, err.error);
        return throwError(() => problem);
      }
      return throwError(() => err);
    })
  );
};
```

Perhatikan bahwa `rfc9457ErrorInterceptor` hanya mengonversi error ketika `err instanceof HttpErrorResponse`. Jika error berasal dari kegagalan logika di luar HTTP (misalnya error sinkron dari fungsi mapper), interceptor meneruskannya apa adanya tanpa menguburnya dalam pesan jaringan palsu.

### Langkah 4 · Membangun CustomerAclService dengan httpResource dan rxResource

Berkas `src/app/core/customer-acl.service.ts` menyatukan kontrak DTO eksternal (`CoreBankingCustomerDto`), model domain aman (`FinCoreCustomerDomain`), helper masking NIK (`maskNikBr04`), fungsi mapper murni (`mapCustomerDtoToDomain`), dan dua metode factory berbasis `httpResource()` dan `rxResource()`.

```ts
// File: src/app/core/customer-acl.service.ts
import { HttpClient, httpResource } from '@angular/common/http';
import { Injectable, type Signal, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';

export interface CoreBankingCustomerDto {
  readonly cif_no: string;
  readonly full_name: string;
  readonly nik_raw: string;
  readonly balance_idr: number;
  readonly business_date_utc: string;
}

export interface FinCoreCustomerDomain {
  readonly cif: string;
  readonly fullName: string;
  readonly maskedNik: string;
  readonly balanceIdr: number;
  readonly businessDateWib: string;
}

export function maskNikBr04(nik: string): string {
  const digits = nik.replace(/\D/g, '');
  if (digits.length < 8) return '****';
  return `${digits.slice(0, 4)}${'*'.repeat(digits.length - 8)}${digits.slice(-4)}`;
}

export function mapCustomerDtoToDomain(
  dto: CoreBankingCustomerDto
): FinCoreCustomerDomain {
  if (!Number.isInteger(dto.balance_idr)) {
    throw new Error(`BR-02: Saldo core banking harus integer Rupiah.`);
  }
  const wibDate = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
  }).format(new Date(dto.business_date_utc));

  return {
    cif: dto.cif_no,
    fullName: dto.full_name.trim(),
    maskedNik: maskNikBr04(dto.nik_raw),
    balanceIdr: dto.balance_idr,
    businessDateWib: wibDate,
  };
}

@Injectable({ providedIn: 'root' })
export class CustomerAclService {
  private readonly http = inject(HttpClient);

  createCustomerHttpResource(cifSignal: Signal<string>) {
    return httpResource<FinCoreCustomerDomain>(
      () => `/api/v1/cif/${cifSignal()}`,
      {
        parse: (raw) => mapCustomerDtoToDomain(raw as CoreBankingCustomerDto),
      }
    );
  }

  createCustomerRxResource(cifSignal: Signal<string>) {
    return rxResource<FinCoreCustomerDomain, string>({
      params: () => cifSignal(),
      stream: ({ params }) =>
        this.http
          .get<CoreBankingCustomerDto>(`/api/v1/cif/${params}`)
          .pipe(map(mapCustomerDtoToDomain)),
    });
  }
}
```

Dua hal penting yang patut Anda cermati di sini. Pertama, `createCustomerHttpResource` meneruskan fungsi `parse` yang otomatis berjalan sebelum nilai disimpan ke `value()`; jika `balance_idr` bukan integer, exception `BR-02` ditangkap oleh resource dan masuk ke state `error()`, sehingga komponen tidak pernah merusak render dengan angka desimal. Kedua, `createCustomerRxResource` menggunakan API terbaru Angular 22 yaitu properti `params` dan `stream` (bukan `request`/`loader` seperti pada versi developer preview lama), sehingga mempermudah penambahan operator RxJS seperti `retry` selektif bila suatu endpoint membutuhkannya.

### Langkah 5 · Mengonsumsi resource di komponen OnPush

Di `src/app/app.component.ts`, komponen tidak lagi meng-inject `HttpClient`, tidak membuat `Subscription`, dan tidak menulis satu baris pun `catchError`. Seluruh state direpresentasikan lewat Signal dan control flow `@if` / `@else if` / `@let`.

```ts
// File: src/app/app.component.ts
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { CustomerAclService } from './core/customer-acl.service';

@Component({
  selector: 'fc-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main>
      <h1>FinCore M09 · HttpClient, httpResource &amp; ACL</h1>
      @if (customerResource.isLoading()) {
        <p data-testid="loading">Memuat profil CIF...</p>
      } @else if (customerResource.hasValue()) {
        @let customer = customerResource.value();
        <section data-testid="customer-card">
          <p>{{ customer.fullName }} ({{ customer.cif }})</p>
          <p data-testid="masked-nik">NIK: {{ customer.maskedNik }}</p>
          <p data-testid="balance">Saldo: Rp {{ customer.balanceIdr }}</p>
        </section>
      } @else if (customerResource.error()) {
        <p role="alert" data-testid="error">Gagal memuat profil CIF.</p>
      }
    </main>
  `,
})
export class AppComponent {
  private readonly acl = inject(CustomerAclService);
  readonly activeCif = signal('CIF-001');
  readonly customerResource = this.acl.createCustomerHttpResource(this.activeCif);
}
```

Perhatikan bagaimana `hasValue()` menjadi penjaga sebelum `@let customer = customerResource.value()`. Jika nanti di tahap UI production Anda menampilkan saldo kepada pengguna cabang, format integer `customer.balanceIdr` menggunakan `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })` atau `CurrencyPipe` dengan `LOCALE_ID: 'id-ID'` agar tampil seperti `Rp12.500.000` (sementara nilai di dalam model tetap integer murni `12500000`). Selain itu, pada blok `@else if (customerResource.error())`, atribut `role="alert"` memastikan screen reader segera mengumumkan kegagalan pemuatan profil nasabah.

### Langkah 6 · Menguji interceptor, ACL, dan httpResource di Vitest 5

Pengujian di `src/app/app.component.spec.ts` memanfaatkan runner bawaan Angular 22 (`@angular/build:unit-test` dengan Vitest 5) dan `provideHttpClientTesting()`. Kita memastikan bahwa: (1) header `X-FinCore-Channel` benar-benar disuntikkan ke request keluar, (2) `httpResource()` memetakan DTO melalui ACL menjadi NIK ter-mask (`BR-04`) dan saldo integer (`BR-02`), serta (3) interceptor menormalkan payload error menjadi RFC 9457.

```ts
// File: src/app/app.component.spec.ts
import {
  HttpClient,
  provideHttpClient,
  withInterceptors,
} from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { beforeEach, describe, expect, it } from 'vitest';
import { AppComponent } from './app.component';
import {
  fincoreCorrelationInterceptor,
  rfc9457ErrorInterceptor,
} from './core/fincore-http.interceptors';
import type { FinCoreProblemDetails } from './core/problem-details';

describe('Modul 09 · httpResource, ACL & RFC 9457 HttpInterceptorFn', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [
        provideZonelessChangeDetection(),
        provideHttpClient(
          withInterceptors([
            fincoreCorrelationInterceptor,
            rfc9457ErrorInterceptor,
          ])
        ),
        provideHttpClientTesting(),
      ],
    }).compileComponents();
  });

  it('memetakan DTO core banking lewat httpResource + ACL (BR-04 masked NIK & BR-02 integer)', async () => {
    const httpTesting = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();

    const req = httpTesting.expectOne('/api/v1/cif/CIF-001');
    expect(req.request.headers.get('X-FinCore-Channel')).toBe('BRANCH-WEB');
    req.flush({
      cif_no: 'CIF-001',
      full_name: 'Siti Rahma',
      nik_raw: '3171000000000001',
      balance_idr: 12500000,
      business_date_utc: '2026-12-16T02:00:00Z',
    });

    await fixture.whenStable();
    fixture.detectChanges();

    expect(
      fixture.nativeElement.querySelector('[data-testid="masked-nik"]')
        ?.textContent
    ).toContain('3171********0001');
    expect(
      fixture.nativeElement.querySelector('[data-testid="balance"]')
        ?.textContent
    ).toContain('12500000');
    httpTesting.verify();
  });

  it('menormalkan respons error backend menjadi RFC 9457 Problem Details', async () => {
    const http = TestBed.inject(HttpClient);
    const httpTesting = TestBed.inject(HttpTestingController);

    const requestPromise = firstValueFrom(http.get('/api/v1/cif/CIF-404')).catch(
      (err: FinCoreProblemDetails) => err
    );

    const req = httpTesting.expectOne('/api/v1/cif/CIF-404');
    req.flush(
      {
        type: 'https://fincore.internal/errors/cif-not-found',
        title: 'CIF Tidak Ditemukan',
        status: 404,
        detail: 'Nasabah CIF-404 tidak terdaftar di cabang aktif.',
      },
      { status: 404, statusText: 'Not Found' }
    );

    const problem = (await requestPromise) as FinCoreProblemDetails;
    expect(problem.status).toBe(404);
    expect(problem.title).toBe('CIF Tidak Ditemukan');
    httpTesting.verify();
  });
});
```

Perhatikan pemanggilan `provideHttpClientTesting()` tepat **setelah** `provideHttpClient(...)` agar backend pengujian menggantikan backend jaringan asli namun tetap menjalankan semua functional interceptor. Pemanggilan `await fixture.whenStable()` dan `httpTesting.verify()` di akhir setiap skenario penting untuk menjamin pemrosesan Signal asinkron sudah tuntas serta tidak ada request HTTP liar yang tertinggal tanpa ekspektasi.

### Menjalankan dan menguji

Masuk ke direktori `./kode/` di PowerShell, pasang dependensi (menggunakan `pnpm`), jalankan unit test Vitest, atau jalankan skrip verifikasi menyeluruh `uji.ps1` yang turut memeriksa build, typecheck, header file, dan seluruh solusi latihan 1–4:

```powershell
cd kode
pnpm install
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Keluaran `pnpm test` yang diharapkan:

```text
Application bundle generation complete. [2.174 seconds]

 RUN  v5.1.2 .../09-integrasi-api-caching-dan-anti-corruption-layer/kode

 ✓  fincore-m09  src/app/app.component.spec.ts (2 tests) 94ms

 Test Files  1 passed (1)
      Tests  2 passed (2)
```

Keluaran akhir `pwsh -NoProfile -File .\uji.ps1` yang diharapkan:

```text
=== Menguji Modul 09 Angular (HttpClient, httpResource & ACL) ===
LULUS  [1/7] Node.js v26.x.x dan pnpm 10.x.x
LULUS  [2/7] kode/ (ng build, tsc --noEmit & ng test Vitest)
LULUS  [3/7] solusi/latihan-1..4 (typecheck & Vitest)
LULUS  [4/7] Header File: di semua berkas kode
LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL
LULUS  [6/7] Struktur kode/ & pnpm-lock.yaml lengkap
LULUS  [7/7] withFetch, httpResource, rxResource & ACL terverifikasi
SEMUA LULUS (7/7 pemeriksaan Modul 09 Angular).
```

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Jangan pernah mengembalikan atau menyimpan PII mentah (`nik_raw`, nomor kartu penuh, token akses) di dalam state SignalStore, log console, URL query string, ataupun disk cache browser; pastikan endpoint sensitif memakai `Cache-Control: no-store`, seluruh cache in-memory dibersihkan seketika saat event logout, dan setiap respons API melewati Anti-Corruption Layer yang memvalidasi skema sebelum menyentuh komponen UI.

Beberapa konvensi operasional yang wajib Anda terapkan pada portal enterprise Angular 22:

- **Pisahkan representasi angka dan tampilan uang (`BR-02`):** simpan nominal selalu dalam integer Rupiah (`balanceIdr: 12500000`) dan format hanya di lapisan tampilan memakai `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })`. Jangan menyimpan string seperti `"Rp 12.500.000"` di dalam cache atau domain model.
- **Disiplin kontrak zona waktu (`BR-05`):** kirim dan terima timestamp dalam UTC (ISO-8601), lalu konversi ke zona waktu cabang (`Asia/Jakarta`, `Asia/Makassar`, atau `Asia/Jayapura`) di ACL atau pipe tampilan. Ini mencegah pergeseran tanggal buku saat teller di Makassar atau Jayapura memproses transaksi mendekati tengah malam.
- **Propagasi header korelasi dan observabilitas:** gabungkan `X-FinCore-Channel` dengan header standar W3C [Traceparent](../../../05-lampiran/glosarium.md#traceparent) agar setiap request dari browser terhubung ke span API gateway di OpenTelemetry. Tampilkan `traceId` dari `FinCoreProblemDetails` secara rapi di banner error sehingga tim cabang tidak perlu mengirim tangkapan layar DevTools.
- **Gunakan base URL lingkungan yang bersih dan domain test terkontrol:** dalam konfigurasi staging atau dokumentasi, gunakan domain fiktif seperti `https://api.fincore.test`, dan hindari hardcoding URL server ke dalam service fitur. Suntikkan base URL lewat `InjectionToken` runtime config (yang akan diperdalam pada modul Docker dan runtime configuration).
- **Batasi penggunaan `parse` dengan validasi runtime ketat:** pada `kode/` kita memakai type assertion ringan `raw as CoreBankingCustomerDto` untuk menjaga fokus pada alur `httpResource`. Di production, padukan ACL dengan validator skema runtime seperti Zod atau fungsi type guard eksplisit yang memeriksa keberadaan dan tipe setiap field DTO sebelum pemetaan dijalankan.
- **Sederhanakan penggunaan `httpResource()` hanya untuk operasi baca (`GET`):** untuk mutasi (`POST`, `PUT`, `PATCH`, `DELETE`) seperti submit persetujuan maker-checker (`BR-01`), gunakan method `HttpClient` eksplisit di dalam service yang dipadukan dengan `exhaustMap` (mencegah klik ganda) dan header `Idempotency-Key` (`BR-03`), lalu lakukan invalidasi cache atau `resource.reload()` setelah server mengonfirmasi sukses.

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Menggunakan operator `retry()` global di dalam interceptor tanpa memfilter method HTTP dan kode status akan memicu pengiriman ulang mutasi `POST` ketika gateway mengalami timeout — di sistem perbankan, hal ini dapat menghasilkan eksekusi ganda atau konflik saldo yang sulit direkonsiliasi.

### 1. Mengulang request POST mutasi tanpa filter status dan method

Kode salah:

```ts
export const naiveRetryInterceptor: HttpInterceptorFn = (req, next) => {
  return next(req).pipe(retry(3));
};
```

**Akibatnya:** saat request `POST https://api.fincore.test/v1/approvals` mengalami timeout `504` setelah backend telanjur memproses persetujuan, Angular mengirim ulang request tiga kali lagi. Error validasi permanen seperti `400` dan `403` pun ikut diulang tanpa manfaat, membebani API gateway dan memperlambat tampilan pesan gagal kepada checker.

Kode benar:

```ts
import { HttpErrorResponse, type HttpInterceptorFn } from '@angular/common/http';
import { retry, timer } from 'rxjs';

export const selectiveRetryInterceptor: HttpInterceptorFn = (req, next) => {
  if (req.method !== 'GET' && req.method !== 'PUT') {
    return next(req);
  }
  return next(req).pipe(
    retry({
      count: 2,
      delay: (err: unknown, retryCount: number) => {
        if (
          err instanceof HttpErrorResponse &&
          (err.status === 429 || err.status === 503)
        ) {
          return timer(300 * 2 ** (retryCount - 1));
        }
        throw err;
      },
    })
  );
};
```

### 2. Membiarkan DTO backend mentah bocor langsung ke template komponen

Kode salah:

```ts
@Component({
  template: `<p>{{ dto.nik_raw }} · Saldo: {{ dto.balance_minor }}</p>`,
})
export class LegacyCustomerCard {
  readonly dto = input.required<CoreBankingCustomerDto>();
}
```

**Akibatnya:** NIK 16 digit tampil terbuka melanggar `BR-04` dan [UU PDP](../../../05-lampiran/glosarium.md#uu-pdp), tipe data nominal tidak divalidasi integer (`BR-02`), dan setiap perubahan nama field `snake_case` dari tim core banking langsung merusak template komponen di seluruh repositori.

Kode benar:

```ts
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<p>{{ customer().maskedNik }} · {{ formattedBalance() }}</p>`,
})
export class CustomerCardComponent {
  readonly customer = input.required<FinCoreCustomerDomain>();
  private readonly idrFormatter = new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  });
  readonly formattedBalance = computed(() =>
    this.idrFormatter.format(this.customer().balanceIdr)
  );
}
```

### 3. Memanggil `http.get().subscribe()` manual di dalam `effect()`

Kode salah:

```ts
constructor() {
  effect(() => {
    const cif = this.activeCif();
    this.isLoading.set(true);
    this.http.get<FinCoreCustomerDomain>(`/api/v1/cif/${cif}`).subscribe((data) => {
      this.customer.set(data);
      this.isLoading.set(false);
    });
  });
}
```

**Akibatnya:** jika `activeCif` berubah cepat dari `'CIF-001'` ke `'CIF-002'`, subscription pertama tidak dibatalkan secara otomatis. Saat respons `'CIF-001'` datang lebih lambat, ia menimpa data `'CIF-002'` di layar ([Race condition](../../../05-lampiran/glosarium.md#race-condition)). Selain itu, error HTTP tidak ditangani sehingga `isLoading` terjebak `true` selamanya.

Kode benar:

```ts
readonly activeCif = signal('CIF-001');
readonly customerResource = this.acl.createCustomerHttpResource(this.activeCif);
```

Dengan `httpResource()`, pembatalan request usang, pelacakan `isLoading()`, serta penangkapan state `error()` ditangani secara otomatis tanpa side effect manual di `effect()`.

### 4. Menggunakan angka floating-point atau mengabaikan normalisasi kunci cache

Kode salah:

```ts
const balanceAfterFee = Number('1250000.10') + Number('0.20'); // 1250000.3000000003
cache.set('cif-01', profile);
cache.delete('CIF-01'); // tidak menghapus entri 'cif-01'
```

**Akibatnya:** aritmatika float IEEE 754 menimbulkan selisih pecahan Rupiah yang melanggar `BR-02`, sementara perbedaan huruf besar-kecil dan spasi membuat invalidasi cache gagal secara diam-diam sehingga saldo lama tetap tampil setelah transaksi berhasil.

Kode benar:

```ts
if (!Number.isInteger(dto.balance_idr)) {
  throw new Error('BR-02: Saldo core banking harus integer Rupiah.');
}
const key = fincoreKeys.cifDetail('cif-01'); // 'fincore:cif:CIF-01'
cache.set(key, profile);
cache.invalidate('CIF-01'); // tepat mengenai 'fincore:cif:CIF-01'
```

## Di dunia nyata

Dalam proyek operasional core banking dan ERP internal seperti **FinCore Portal** (`*.fincore.test`), integrasi API jarang dimulai dari kanvas hijau. Portal web harus berkomunikasi sekaligus dengan layanan core banking lama (payload `snake_case`, saldo string desimal `"1500000.00"`, status error tidak seragam) dan microservice modern berbasis OpenAPI serta RFC 9457.

Arsitektur modul ini menentukan kelincahan tim saat kontrak backend berubah. Ketika core banking memisahkan field `nik_raw` ke endpoint pengungkapan PII ber-audit (`BR-04`), squad frontend hanya memperbarui mapper `CustomerAclService` beserta unit test Vitest-nya; komponen approval maker-checker (`BR-01`) dan tabel transaksi tetap utuh.

Di sisi keamanan cabang, kombinasi `FetchBackend`, `Cache-Control: no-store` untuk data sensitif, dan pembersihan cache berbasis `fincoreKeys` saat logout mencegah kebocoran sisa data nasabah lintas operator di komputer yang dipakai bergantian. Sementara itu, `traceId` di `FinCoreProblemDetails` memangkas waktu investigasi kendala karena setiap keluhan teller langsung membawa kunci korelasi log backend.

## Latihan

Seluruh latihan memiliki implementasi referensi dan unit test Vitest di folder `./solusi/`. Pastikan Anda menjalankan `pnpm install`, `pnpm run typecheck`, dan `pnpm test` pada masing-masing folder latihan untuk memvalidasi hasil pekerjaan Anda.

1. **[Dasar] Latihan 1 · ACL Mapper DTO Core Banking ke FinCore Domain (`solusi/latihan-1/`):** Implementasikan fungsi murni `mapCustomerDto` pada `src/customer-acl.ts` yang memvalidasi `balance_idr` sebagai integer non-negatif (`BR-02`), melakukan masking NIK menjadi format 4 digit awal + bintang + 4 digit akhir (`BR-04`), dan mengembalikan objek `CleanCustomerDomain`.
   - *Kriteria selesai:* seluruh unit test di `solusi/latihan-1/test/customer-acl.test.ts` lulus (termasuk skenario melempar error `/BR-02/` untuk nilai `10.5`), dan `pnpm run typecheck` bebas error TypeScript strict.
2. **[Dasar] Latihan 2 · Parser RFC 9457 Problem Details (`solusi/latihan-2/`):** Bangun fungsi `normalizeProblemDetails` pada `src/rfc9457.ts` yang mempertahankan field `type`, `title`, `status`, dan `detail` dari objek JSON `application/problem+json` valid serta menghasilkan fallback seragam ketika payload berupa teks mentah seperti `'Bad Gateway'`.
   - *Kriteria selesai:* `solusi/latihan-2/test/rfc9457.test.ts` lulus untuk kedua skenario (JSON valid `422` dan teks mentah `502`), serta `pnpm run typecheck` hijau tanpa memakai tipe `any`.
3. **[Menengah] Latihan 3 · Kebijakan Retry Selektif (`solusi/latihan-3/`):** Rancang fungsi `shouldRetryHttpStatus(method, status, attempt, maxAttempts)` pada `src/retry-policy.ts` yang menolak semua retry untuk `POST`, menolak kode non-transient seperti `404`, membatasi percobaan sesuai `maxAttempts`, dan hanya mengizinkan retry `GET`/`PUT` pada status `429` dan `503`.
   - *Kriteria selesai:* seluruh 5 assertion pada `solusi/latihan-3/test/retry-policy.test.ts` lulus dan `pnpm run typecheck` selesai dengan exit code 0.
4. **[Tantangan] Latihan 4 · Query Key Factory & Cache Invalidasi per CIF (`solusi/latihan-4/`):** Implementasikan helper `fincoreKeys.cifDetail` dengan normalisasi `trim().toUpperCase()` serta pabrik cache generik `createCifCache<T>()` (`get`, `set`, `invalidate`) pada `src/cif-cache.ts` yang memastikan konsistensi kunci lintas kapitalisasi dan spasi.
   - *Kriteria selesai:* unit test `solusi/latihan-4/test/cif-cache.test.ts` lulus untuk normalisasi `' cif-01 '` menjadi `'fincore:cif:CIF-01'`, baca/tulis lintas kapitalisasi, dan invalidasi yang mengembalikan `true` lalu menghapus entri hingga `get()` bernilai `undefined`.

## Ringkasan

- `provideHttpClient(withFetch(), withInterceptors([...]))` mengaktifkan `FetchBackend` modern yang ramah SSR/Zoneless serta pipeline functional interceptor berbasis immutability tanpa boilerplate class `NgModule`.
- Menormalkan error HTTP di satu titik lewat RFC 9457 `FinCoreProblemDetails` menghilangkan tebakan bentuk payload gagal di komponen dan memudahkan pelacakan insiden melalui `traceId`.
- `httpResource()`, `rxResource()` (dengan `params` dan `stream`), serta `resource()` menghadirkan data fetching deklaratif berbasis Signal yang otomatis membatalkan request usang untuk mencegah race condition.
- Anti-Corruption Layer (`mapCustomerDtoToDomain`) menjaga batas domain FinCore tetap bersih dengan menegakkan invariant saldo integer (`BR-02`), masking NIK sejak pintu masuk (`BR-04`), dan konversi zona waktu bisnis WIB (`BR-05`).
- Kebijakan retry otomatis wajib selektif: hanya untuk method idempoten (`GET`/`PUT`) pada status sementara (`429`/`503`) dengan backoff; mutasi `POST` harus dilindungi `Idempotency-Key` (`BR-03`), bukan retry membabi buta.
- Query key factory menormalkan kunci cache secara deterministik agar invalidasi pasca-mutasi maker-checker (`BR-01`) selalu tepat sasaran, sementara data PII sensitif wajib memakai `Cache-Control: no-store` dan dibersihkan saat logout.
- Pola legacy class `HttpInterceptor`, `XMLHttpRequest`, dan `subscribe()` manual di komponen dapat dimigrasikan bertahap ke `HttpInterceptorFn` dan resource Signal tanpa menghentikan pengembangan fitur berjalan.

## Referensi resmi

- [Angular Docs: HttpClient & Interceptors](https://angular.dev/guide/http)
- [Angular Docs: Async Reactivity with Resources](https://angular.dev/guide/signals/resource)
- [Angular Docs: Testing HTTP Requests (`provideHttpClientTesting`)](https://angular.dev/guide/http/testing)
- [IETF RFC 9457: Problem Details for HTTP APIs](https://www.rfc-editor.org/rfc/rfc9457.html)
- [MDN Web Docs: Fetch API & AbortSignal](https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API)
- [Vitest Documentation](https://vitest.dev/guide/)

## Checkpoint capstone

- [x] Integrasi API portal FinCore memakai `FetchBackend`, `HttpInterceptorFn` (RFC 9457), `httpResource()`, dan Anti-Corruption Layer pada [Capstone FinCore Portal Milestone M2](../../capstone-fincore-portal/README.md).
- [ ] Menambahkan propagasi header `Idempotency-Key` (`BR-03`) dan `traceparent` OpenTelemetry pada layanan mutasi approval maker-checker (`BR-01`) sebelum melanjutkan ke Milestone M3.

---

**Navigasi:** [← Modul 08: Client State & State Machine](../08-client-state-dan-state-machine/README.md) · [Bagian II: State, Data & UI](../README.md) · [Modul 10: Styling Modern & Aksesibilitas →](../10-styling-modern-design-system-dan-aksesibilitas/README.md) · [Silabus](../../../SILABUS.md)
