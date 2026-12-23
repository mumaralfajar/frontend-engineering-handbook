# Modul 17 · Error Handling, Observability & Monitoring Web

> **Track:** Angular (TypeScript 6 · Signals/Zoneless) · **Bagian III:** Production-ready · **Level:** Menengah · **Estimasi:** ±4 jam  
> **Prasyarat:** Menguasai `ErrorHandler`, `HttpInterceptorFn`, dan perlindungan PII (Modul 09, 13–14).

Modul ini membangun observabilitas end-to-end pada **FinCore Portal** (Angular 22 Zoneless) melalui `ErrorHandler` global kustom dengan redaksi PII (`BR-04`), propagasi header W3C [traceparent](../../../05-lampiran/glosarium.md#traceparent) dan `X-Correlation-Id` lewat `HttpInterceptorFn`, serta pemantauan error dan [RUM](../../../05-lampiran/glosarium.md#rum) Web Vitals menuju [OpenTelemetry](../../../05-lampiran/glosarium.md#opentelemetry) (`otel-lgtm`) dan Sentry.

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Mengimplementasikan `ErrorHandler` global kustom pada `appConfig` Angular 22 Zoneless untuk menangkap exception tak tertangani tanpa memicu loop kegagalan.
2. Mengonfigurasi `HttpInterceptorFn` dengan `withFetch()` untuk menyuntikkan header W3C [traceparent](../../../05-lampiran/glosarium.md#traceparent) (`00-<32hex>-<16hex>-01`) dan `X-Correlation-Id` berbasis Web Crypto API.
3. Menerapkan redaksi PII sesuai `BR-04` dan [UU PDP](../../../05-lampiran/glosarium.md#uu-pdp) (NIK 16 digit, token `Bearer`, dan query string URL) sebelum payload meninggalkan browser.
4. Mengklasifikasikan keparahan error (`WARN`, `ERROR`, `FATAL`) serta memformat payload [RUM](../../../05-lampiran/glosarium.md#rum) [Core Web Vitals](../../../05-lampiran/glosarium.md#core-web-vitals) ([INP](../../../05-lampiran/glosarium.md#inp), [LCP](../../../05-lampiran/glosarium.md#lcp), [CLS](../../../05-lampiran/glosarium.md#cls)) untuk `otel-lgtm`.
5. Menguji interceptor dan redaksi NIK pada `FinCoreGlobalErrorHandler` dengan Vitest 5 serta `HttpTestingController`.
6. Mengaudit dan merefaktor pola legacy (`HTTP_INTERCEPTORS`, `subscribe({ error: () => {} })`, `bypassSecurityTrustHtml`, dan logging PII mentah).

---

## Konsep

### Masalah yang diselesaikan

Saat **FinCore Portal** (`portal.fincore.test`) dipakai teller dan supervisor di banyak cabang, debugging tidak lagi berlangsung di DevTools lokal. Browser menjalankan bundle production yang di-minify, koneksi cabang bisa fluktuatif saat tutup buku, dan laporan masalah biasanya hanya berbunyi: "layar persetujuan macet jam 14.32".

Tanpa observabilitas terstruktur, tiga masalah muncul bersamaan:

1. **Kegagalan senyap.** Blok `catch` kosong atau callback RxJS tanpa penerusan error menyembunyikan kegagalan persetujuan maker-checker (`BR-01`) sampai nasabah melapor.
2. **Konteks frontend–backend terputus.** Saat API Gateway mengembalikan `504`, log browser dan log Spring Boot terpisah tanpa ID korelasi tunggal sehingga triase bergantung pada tebakan timestamp.
3. **Kebocoran PII di log.** Mengirim `HttpErrorResponse` mentah atau URL lengkap ke APM pihak ketiga dapat mengekspor NIK 16 digit, token `Bearer`, dan query string sensitif, melanggar `BR-04` dan [UU PDP](../../../05-lampiran/glosarium.md#uu-pdp).

Modul ini menyatukan pintu tangkap error (`FinCoreGlobalErrorHandler`), redaksi sebelum penyimpanan/pengiriman (`TelemetryService`), injeksi distributed trace (`tracePropagationInterceptor`), klasifikasi alert, serta metrik RUM bebas PII.

### Tiga pilar observabilitas dan peran ganda ID korelasi

Observabilitas browser bertumpu pada tiga sinyal telemetri dengan peran, struktur penyimpanan, dan profil biaya yang berbeda:

| Pilar | Pertanyaan yang dijawab | Contoh di FinCore | Komponen `otel-lgtm` | Risiko utama |
|---|---|---|---|---|
| **Logs** | Peristiwa diskrit apa yang gagal? | Exception `ErrorHandler`, penolakan guard `BR-01` | Grafana Loki | Kebocoran PII (`BR-04`) dan volume loop |
| **Metrics / RUM** | Seberapa sehat UX agregat? | `p75` [LCP](../../../05-lampiran/glosarium.md#lcp), [INP](../../../05-lampiran/glosarium.md#inp), [CLS](../../../05-lampiran/glosarium.md#cls), rasio `5xx` per route | Grafana Mimir | Ledakan cardinality dari label dinamis |
| **Traces** | Di layanan mana latensi terjadi? | Perjalanan span dari browser ke Spring Boot dan database | Grafana Tempo | Kebocoran header ke pihak ketiga, CORS preflight |

Untuk log terstruktur di production, hindari menumpuk seluruh informasi dalam satu kalimat bebas yang sulit difilter. Gunakan skema field yang stabil: `timestamp` dalam UTC ISO-8601, `severity` (`WARN`/`ERROR`/`FATAL`), `service.name` (`fincore-portal`), `app.version`, `correlationId`, `traceId`, dan `redactedMessage`. Pemisahan field tersebut membuat query Loki tetap cepat meski volume log mencapai jutaan baris per hari, sekaligus mencegah kebocoran payload tak terduga ke dalam field terindeks.

Di Grafana `otel-lgtm`, ketiga pilar saling bertaut dalam satu alur investigasi: lonjakan rasio `5xx` atau `p75` INP di grafik Mimir menjadi alarm awal, pencarian `correlationId` di Loki membuka rincian log error yang sudah disensor, lalu `traceId` membawa SRE langsung ke flame graph lintas layanan di Tempo. Dalam alur itu, **`traceparent`** dan **`X-Correlation-Id`** saling melengkapi, bukan duplikat:

- **`traceparent`** dipakai mesin dan collector untuk merekonstruksi pohon span induk–anak lintas layanan secara standar lintas vendor (browser, API Gateway, Spring Boot, hingga driver database).
- **`X-Correlation-Id`** (misalnya `fc-a1b2c3d4e5f6`) dirancang ramah manusia agar mudah ditampilkan di banner error UI, dibacakan melalui telepon ke IT Helpdesk, dan dikutip di tiket insiden tanpa mengekspos string hex 55 karakter.

Perbedaan karakter ketiga sinyal juga memengaruhi strategi **sampling**. Metrik RUM bersifat agregat dan sangat hemat ruang sehingga umumnya dikirim penuh untuk seluruh pengguna. Sebaliknya, trace penuh dari setiap request rutin seperti `/api/v1/health` cepat membengkakkan biaya penyimpanan Tempo, sehingga tim SRE mengombinasikan rasio sampling rendah untuk request sukses rutin dengan retensi 100% untuk setiap trace yang berakhir dengan status `5xx` atau melewati ambang latensi SLO.

### Arsitektur `ErrorHandler` global di Angular 22 Zoneless

Pada Angular klasik, Zone.js mem-patch API asinkron seperti `setTimeout`, event DOM, dan `Promise` agar setiap error mengalir ke token dependency injection `ErrorHandler`. Dengan **`provideZonelessChangeDetection()`** di Angular 22, overhead monkey-patching Zone.js hilang, bundle menjadi lebih ramping, dan stack trace lebih mudah dibaca. Sebagai gantinya, runtime Angular memasang listener global untuk event `error` dan `unhandledrejection` sehingga exception di event handler template, efek Signal, lifecycle hook, maupun promise tak tertangani tetap masuk ke `ErrorHandler.handleError(error: unknown)`.

Perlu Anda catat juga satu celah waktu yang sering terlupakan: `ErrorHandler` baru aktif **setelah** dependency injection container selesai diinisialisasi. Jika terjadi kegagalan fatal pada fase startup sebelum aplikasi sempat ter-render—misalnya modul gagal diunduh atau konfigurasi runtime gagal di-parse—error tersebut jatuh ke `.catch((err) => ...)` pada `bootstrapApplication(AppComponent, appConfig)` di `src/main.ts`. Karena itu, bootstrap catch tetap perlu logging terstruktur yang aman dan fallback pesan HTML statis bila perlu agar teller tidak menghadapi layar putih tanpa penjelasan.

Empat prinsip desain yang wajib dipegang saat membangun `FinCoreGlobalErrorHandler`:

1. **Perlakukan `error` sebagai `unknown`.** Kode JavaScript dapat melempar instance `Error`, `HttpErrorResponse`, string, objek polos, `null`, atau `undefined`. Di TypeScript 6 `strict: true`, selalu periksa `error instanceof Error` sebelum membaca `.message` agar handler tidak melempar exception sekunder ketika menangani objek asing.
2. **Jangan jadikan `ErrorHandler` pengganti penanganan bisnis.** `ErrorHandler` adalah jaring pengaman terakhir. Kegagalan yang bisa dipulihkan (seperti `409 Conflict` saat checker menyetujui transaksi yang baru saja di-reject oleh supervisor lain, atau `422` validasi form nominal `BR-02`) tetap ditangani komponen atau store agar UI memberi umpan balik kontekstual.
3. **Hindari siklus rekursif.** Jangan mengirim laporan error memakai `HttpClient` biasa yang melewati interceptor yang sama; jika collector sedang down (`503`), kegagalan pengiriman akan memicu `ErrorHandler` lagi secara tak terbatas, membekukan browser teller, dan membanjiri jaringan cabang. Di production, gunakan `fetch` terisolasi, `navigator.sendBeacon`, atau mekanisme batching SDK di luar interceptor chain.
4. **Pisahkan adapter Angular dari logika telemetri.** Dengan menempatkan `createW3cTraceparent()` dan `redactNikBr04()` sebagai pure function di `telemetry.service.ts` dan menyuntikkan `TelemetryService` melalui `inject()`, unit test dapat menguji logika sanitasi maupun `ErrorHandler` secara deterministik tanpa ketergantungan pada objek global `window` atau Chrome headless.

Menyimpan entri log teredaksi ke `signal<readonly TelemetryLogEntry[]>([])` memungkinkan komponen `OnPush` Zoneless menampilkan status telemetri secara reaktif tanpa memanggil `ChangeDetectorRef.detectChanges()` secara manual. Di production, batasi array ini sebagai ring buffer (misalnya 50 entri terakhir) agar sesi panjang teller selama 8 jam nonstop tidak mengalami kebocoran memori ketika terjadi lonjakan warning.

### Distributed tracing: W3C Trace Context (`traceparent`)

Header `traceparent` mengikuti format tetap empat segmen yang dipisahkan tanda hubung sesuai standar W3C Trace Context:

```text
00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01
│  │                                │                │
│  │                                │                └─ trace-flags (1 byte): 01 = sampled, 00 = not sampled
│  │                                └─ parent-id / span-id (8 byte / 16 hex)
│  └─ trace-id (16 byte / 32 hex)
└─ version (1 byte): selalu "00"
```

Pembangkitan ID wajib memakai **Web Crypto API (`crypto.getRandomValues`)**, bukan `Math.random()`. Pada ratusan sesi cabang aktif bersamaan, `Math.random()` memiliki entropi terbatas sehingga berisiko menimbulkan kolisi `trace-id` yang menggabungkan dua transaksi nasabah berbeda dalam satu pohon span Tempo—sebuah masalah serius saat tim melakukan audit forensik. Perlu diingat pula aturan resmi spesifikasi W3C: `trace-id` yang seluruhnya nol (`00000000000000000000000000000000`) maupun `span-id` yang seluruhnya nol (`0000000000000000`) dianggap **tidak valid** dan wajib ditolak oleh validator gateway atau collector.

Pada alur operasional yang kompleks—misalnya saat satu klik tombol "Muat Ringkasan" memicu tiga request paralel (`saldo`, `mutasi`, dan `status persetujuan`)—pola production tingkat lanjut mempertahankan **satu `trace-id` yang sama** untuk aksi pengguna tersebut namun membangkitkan **`span-id` baru** bagi masing-masing request HTTP. Dengan cara ini, flame graph Tempo menampilkan ketiga request berjajar rapi di bawah satu span induk klik pengguna, bukan sebagai tiga trace terpisah. Sementara itu, bit `01` pada `trace-flags` memberi sinyal `sampled` kepada backend agar Spring Boot meneruskan keputusan sampling yang konsisten (`parent-based sampling`).

Dari sisi jaringan, mengirim `traceparent` dan `X-Correlation-Id` lintas origin dari `https://portal.fincore.test` ke `https://api.fincore.test` membuat browser memperlakukan request sebagai non-simple request dan memicu preflight CORS `OPTIONS`. Backend Spring Boot wajib mencantumkan keduanya di `Access-Control-Allow-Headers` dan mengekspos `X-Correlation-Id` lewat `Access-Control-Expose-Headers` bila frontend perlu membaca ID yang dihasilkan server dari response header. Apabila header tersebut terlewat saat deploy staging, seluruh panggilan API gagal di browser meskipun pengujian `curl` atau `HttpTestingController` di Vitest terlihat hijau. Yang paling krusial: **terapkan allowlist origin** agar header internal tidak pernah dikirim ke CDN atau API pihak ketiga, sebab kebocoran header tersebut memicu kegagalan CORS eksternal dan membuka informasi topologi internal.

### Threat model PII pada telemetri (`BR-04` dan UU PDP)

Sistem log dan APM sering menjadi titik kebocoran tersembunyi karena banyak tim fokus mengamankan layar transaksi dan database utama, tetapi lupa bahwa dashboard error menyimpan salinan teks kegagalan sistem. Staf infrastruktur, engineer SRE, atau pemegang role `AUDITOR_READONLY` mungkin berhak membuka Grafana atau Sentry tanpa memiliki otorisasi melihat data pribadi nasabah. Dalam rezim `BR-04` dan [UU PDP](../../../05-lampiran/glosarium.md#uu-pdp), memindahkan NIK penuh atau kredensial aktif ke sistem monitoring pihak ketiga memperluas permukaan serangan secara signifikan.

Jalur kebocoran utama di aplikasi Angular meliputi:

- Pesan exception atau `HttpErrorResponse.message` yang memuat NIK 16 digit, nomor rekening, atau header `Authorization: Bearer ...`.
- Query string URL sensitif (misalnya `/cif?nik=3171000000000001`) pada breadcrumb navigasi, atribut trace, dan metrik RUM.
- Stack trace atau objek error yang menyertakan argumen input, URL lengkap ber-token, atau karakter newline (`\r\n`) yang memicu risiko log injection pada log parser teks.
- Capture body HTTP atau fitur session replay yang tidak mengecualikan input formulir transaksi dan saldo (`BR-02`).
- Pencetakan objek error mentah ke `console.error` di perangkat cabang, yang dapat diekspor pengguna melalui file log DevTools.

Mitigasinya menerapkan **defense-in-depth (pertahanan berlapis)**:

1. **Redaksi di browser:** jalankan `redactNikBr04` (`3171000000000001` → `3171********0001`) dan sensor `Bearer [REDACTED]` sebelum string menyentuh memori Signal, `console`, atau jaringan.
2. **Minimasi sumber:** hindari menaruh NIK atau nomor rekening di URL query string (gunakan `POST` body atau identifier internal non-PII) serta buang query string pada payload metrik RUM (`route.split('?')[0] || '/'`).
3. **Scrubbing di collector:** regex di browser sangat efektif sebagai garis depan, namun tidak akan menangkap 100% variasi—misalnya NIK yang ditulis dengan spasi (`3171 0000 0000 0001`), dipisah tanda hubung, atau berada dalam JSON ter-encode. Selain itu, deret 16 digit acak juga dapat beririsan dengan nomor kartu atau nomor referensi tertentu sehingga aturan masking perlu diuji terhadap false positive. Karena itu, pasang redaction/transform processor di OpenTelemetry Collector (`otel.fincore.test`) sebagai lapisan kedua sebelum data diteruskan ke Loki, Tempo, atau Sentry.

Ingat pula pemisahan arsitektural di domain perbankan: **log telemetri observabilitas bukan audit trail bisnis.** Audit trail pengungkapan NIK penuh (`BR-04`) atau persetujuan transaksi (`BR-01`) wajib ditulis secara immutable oleh backend ke penyimpanan khusus bertanda tangan dengan kontrol akses ketat, bukan ke log error sementara di Grafana atau Sentry.

### RUM, Core Web Vitals, dan klasifikasi keparahan error

Aplikasi yang bebas crash tetap dapat mengganggu operasional jika interaksi lambat atau layout melompat. [Core Web Vitals](../../../05-lampiran/glosarium.md#core-web-vitals) diukur pada **persentil ke-75 (`p75`)**, bukan rata-rata (mean), karena rata-rata menyembunyikan pengalaman buruk di lapangan. Sebagai ilustrasi, jika 90 teller di kantor pusat menikmati INP `40 ms` sedangkan 10 teller cabang terpencil dengan laptop lawas mengalami INP `1.200 ms`, nilai rata-rata terlihat lulus di angka `156 ms`—padahal sepersepuluh tenaga operasional bank merasakan aplikasi macet setiap kali mengetik. Evaluasi `p75` per route menyingkap ketimpangan tersebut sejak dini.

Tiga metrik inti yang dipantau FinCore:

- **[LCP](../../../05-lampiran/glosarium.md#lcp) (`<= 2500 ms`):** kecepatan tampil konten utama seperti tabel antrean persetujuan atau ringkasan CIF; sensitif terhadap ukuran bundle awal dan waterfall request.
- **[INP](../../../05-lampiran/glosarium.md#inp) (`<= 200 ms`):** responsivitas dari *seluruh* interaksi pengguna (klik tombol, ketik filter, navigasi keyboard data grid) hingga frame visual berikutnya; arsitektur Signals + Zoneless + `OnPush` meminimalkan pekerjaan thread utama sehingga INP tetap rendah.
- **[CLS](../../../05-lampiran/glosarium.md#cls) (`<= 0.1`):** kestabilan visual agar pergeseran baris atau header tabel tidak memicu mis-click persetujuan transaksi.

Jaga **cardinality label** metrik di Mimir/Prometheus: setiap kombinasi unik label (`serviceName`, `metric`, `route`) membentuk satu deret waktu baru di memori database metrik. Nilai `route` tidak boleh berisi query string (`/cif?nik=...`) maupun ID dinamis (`/approval/tx-9827341`); normalisasi path dinamis menjadi template statis `/approval/:id` menjaga konsumsi memori server monitoring tetap terkendali sekaligus melindungi PII.

Untuk mencegah **alert fatigue** yang membuat tim mengabaikan notifikasi penting, klasifikasikan setiap error menjadi tiga level sebelum routing ke Sentry. Alih-alih memasang alert mentah setiap kali muncul satu error `500`, kombinasikan klasifikasi ini dengan pemantauan **SLO burn rate** (seberapa cepat anggaran error bulanan terkuras):

| Level | Pemicu | Contoh FinCore | Tindak lanjut |
|---|---|---|---|
| `WARN` | Status HTTP `4xx` | `404` CIF tidak ditemukan, `403` pelanggaran `BR-01`, `422` validasi form | Dashboard & tren; tanpa paging on-call |
| `ERROR` | Anomali klien non-fatal | Abort jaringan atau state tak terduga terisolasi | Evaluasi harian jam kerja |
| `FATAL` | Status `5xx` atau unhandled exception | `503`/`504` persetujuan, `TypeError` runtime | Alert real-time SRE berbasis burn rate |

### Alur end-to-end dan strategi verifikasi

```mermaid
flowchart LR
    U["Teller / CS (portal.fincore.test)"] --> A["Komponen Angular 22 (OnPush, Zoneless)"]
    A --> I["HttpClient + tracePropagationInterceptor"]
    I -->|"traceparent + X-Correlation-Id"| G["API Gateway / Spring Boot (api.fincore.test)"]
    G --> T["Grafana Tempo (Distributed Trace)"]
    A -->|"Unhandled Error / 5xx"| E["FinCoreGlobalErrorHandler"]
    E --> S["TelemetryService (redactNikBr04)"]
    S -->|"Log teredaksi"| L["OpenTelemetry Collector / Sentry / Loki"]
    A -->|"INP, LCP, CLS (tanpa query)"| M["RUM Formatter -> Mimir"]
    L --> T
```

```mermaid
sequenceDiagram
    participant UI as FinCore Portal (Angular 22)
    participant INT as tracePropagationInterceptor
    participant API as Spring Boot API Gateway
    participant EH as FinCoreGlobalErrorHandler
    participant TEL as TelemetryService / Collector

    UI->>INT: GET /api/v1/cif/summary
    INT->>INT: Buat traceparent dan X-Correlation-Id
    INT->>API: Kirim request ber-header tracing
    API-->>INT: 504 Gateway Timeout (pesan berisi NIK)
    INT-->>EH: Propagasi error tak tertangani
    EH->>TEL: captureError(error)
    TEL->>TEL: Redaksi NIK BR-04 dan catat correlationId
    TEL-->>UI: Perbarui signal logs teredaksi
    TEL->>TEL: Kirim event tersensor ke collector
```

Di unit test **Vitest 5**, kontrak diverifikasi cepat tanpa menyalakan Grafana: `HttpTestingController` memastikan regex `traceparent` dan prefix `fc-` pada `X-Correlation-Id`, sementara pemanggilan langsung `errorHandler.handleError(...)` memvalidasi redaksi NIK `BR-04`.

### Legacy Bridge Note

Saat memigrasikan proyek Angular warisan ke Angular 22 Zoneless, gunakan peta refaktor berikut untuk mengaudit pola observabilitas dan keamanan log secara sistematis:

| Pola legacy | Risiko utama | Padanan Angular 22 modern |
|---|---|---|
| Class interceptor (`implements HttpInterceptor` + `HTTP_INTERCEPTORS` di `NgModule`) | Boilerplate tinggi, rentan lupa `multi: true`, sulit di-tree-shake | `HttpInterceptorFn` pada `provideHttpClient(withFetch(), withInterceptors([...]))` |
| `ErrorHandler` yang memanggil `console.error(error)` atau `JSON.stringify(error)` | Membocorkan NIK, token `Bearer`, dan `HttpErrorResponse` (`BR-04`) | `FinCoreGlobalErrorHandler` + `sanitizeTelemetryPayload` sebelum penyimpanan/pengiriman |
| `subscribe({ error: () => {} })` atau `catchError(() => EMPTY)` | Kegagalan `5xx` hilang senyap tanpa jejak di Grafana/Sentry | Teruskan ke `TelemetryService.captureError(err)` dan tampilkan banner referensi UI |
| `bypassSecurityTrustHtml` pada pesan error backend | Celah reflected XSS tepat di halaman atau dialog error | Interpolasi teks polos `{{ ... }}` yang di-escape otomatis oleh Angular |
| Karma/Jasmine dan Protractor | Pipeline CI lambat, maintenance toolchain legacy | **Vitest 5** (`HttpTestingController`) untuk unit test dan **Playwright** untuk audit E2E |

Saat melakukan migrasi bertahap pada repositori besar, mulai dengan memasang `FinCoreGlobalErrorHandler` dan `tracePropagationInterceptor` di level root terlebih dahulu agar seluruh fitur baru maupun lama langsung terlindungi jaring pengaman telemetri, lalu jadwalkan pembersihan pola `subscribe({ error: () => {} })` per domain menggunakan aturan lint internal.

---

## Praktik

Kode berikut dikutip langsung dari proyek pendamping di `./kode/` (Angular `22.3.3`, TypeScript `6.0.3` `strict: true`, `strictTemplates: true`, `rxjs@7.8.2`, `vitest@5.1.2`).

### Langkah 1 · Membangun `TelemetryService`

`kode/src/app/core/telemetry.service.ts` menyatukan generator W3C `traceparent` berbasis `crypto.getRandomValues`, fungsi redaksi `BR-04`, dan Signal baca-saja untuk menyimpan log teredaksi secara immutable.

```ts
// File: src/app/core/telemetry.service.ts
import { Injectable, signal } from '@angular/core';

export interface TelemetryLogEntry {
  readonly correlationId: string;
  readonly traceparent: string;
  readonly redactedMessage: string;
}

function randomHex(byteLength: number): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function createW3cTraceparent(): string {
  return `00-${randomHex(16)}-${randomHex(8)}-01`;
}

export function redactNikBr04(text: string): string {
  return text.replace(/\b(\d{4})\d{8}(\d{4})\b/g, '$1********$2');
}

@Injectable({ providedIn: 'root' })
export class TelemetryService {
  private readonly logsSignal = signal<readonly TelemetryLogEntry[]>([]);
  readonly logs = this.logsSignal.asReadonly();

  createCorrelationHeaders(): {
    readonly traceparent: string;
    readonly correlationId: string;
  } {
    return {
      traceparent: createW3cTraceparent(),
      correlationId: `fc-${randomHex(6)}`,
    };
  }

  captureError(error: unknown): void {
    const raw =
      error instanceof Error ? error.message : String(error ?? 'Unknown error');
    const headers = this.createCorrelationHeaders();
    this.logsSignal.update((list) => [
      ...list,
      {
        correlationId: headers.correlationId,
        traceparent: headers.traceparent,
        redactedMessage: redactNikBr04(raw),
      },
    ]);
  }
}
```

Perhatikan peran masing-masing detail pada kode di atas: `randomHex(16)` menghasilkan 32 karakter hex untuk `trace-id`, `randomHex(8)` menghasilkan 16 karakter hex untuk `span-id`, dan `randomHex(6)` membentuk akhiran 12 karakter hex pada `X-Correlation-Id`. Sementara itu, `redactNikBr04` mempertahankan 4 digit awal dan 4 digit akhir (`3171000000000001` → `3171********0001`) agar operator masih dapat melakukan pengecekan wilayah/akhiran kasar tanpa membuka identitas penuh (`BR-04`).

### Langkah 2 · Mengimplementasikan `FinCoreGlobalErrorHandler`

Kelas tipis di `kode/src/app/core/global-error.handler.ts` bertindak sebagai adapter dari hook `ErrorHandler` Angular ke `TelemetryService` tanpa melempar ulang exception. Penggunaan `inject(TelemetryService)` memenuhi aturan `strictInjectionParameters: true` dan memudahkan penggantian mock provider saat pengujian unit.

```ts
// File: src/app/core/global-error.handler.ts
import { type ErrorHandler, Injectable, inject } from '@angular/core';
import { TelemetryService } from './telemetry.service';

@Injectable()
export class FinCoreGlobalErrorHandler implements ErrorHandler {
  private readonly telemetry = inject(TelemetryService);

  handleError(error: unknown): void {
    this.telemetry.captureError(error);
  }
}
```

### Langkah 3 · Menyuntikkan `traceparent` dan `X-Correlation-Id` lewat `HttpInterceptorFn`

`kode/src/app/core/trace-propagation.interceptor.ts` meng-clone setiap `HttpRequest` (immutable) untuk menyematkan header tracing. Di aplikasi production yang juga memanggil domain luar, tambahkan allowlist origin sebelum `req.clone(...)`.

```ts
// File: src/app/core/trace-propagation.interceptor.ts
import type { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { TelemetryService } from './telemetry.service';

export const tracePropagationInterceptor: HttpInterceptorFn = (req, next) => {
  const telemetry = inject(TelemetryService);
  const { traceparent, correlationId } = telemetry.createCorrelationHeaders();
  const tracedReq = req.clone({
    setHeaders: {
      traceparent,
      'X-Correlation-Id': correlationId,
    },
  });
  return next(tracedReq);
};
```

### Langkah 4 · Mendaftarkan provider pada `appConfig` Zoneless

`kode/src/app/app.config.ts` mengaktifkan `provideZonelessChangeDetection()`, mengganti `ErrorHandler` default, dan menyalakan `provideHttpClient` dengan `withFetch()`.

```ts
// File: src/app/app.config.ts
import {
  provideHttpClient,
  withFetch,
  withInterceptors,
} from '@angular/common/http';
import {
  type ApplicationConfig,
  ErrorHandler,
  provideZonelessChangeDetection,
} from '@angular/core';
import { FinCoreGlobalErrorHandler } from './core/global-error.handler';
import { tracePropagationInterceptor } from './core/trace-propagation.interceptor';

export const appConfig: ApplicationConfig = {
  providers: [
    provideZonelessChangeDetection(),
    { provide: ErrorHandler, useClass: FinCoreGlobalErrorHandler },
    provideHttpClient(
      withFetch(),
      withInterceptors([tracePropagationInterceptor])
    ),
  ],
};
```

### Langkah 5 · Menampilkan jumlah log teredaksi di `AppComponent`

Komponen standalone `OnPush` pada `kode/src/app/app.component.ts` membaca `telemetry.logs()` langsung dari template secara aman.

```ts
// File: src/app/app.component.ts
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { TelemetryService } from './core/telemetry.service';

@Component({
  selector: 'fc-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main>
      <h1>FinCore M17 · Global ErrorHandler &amp; OpenTelemetry Trace</h1>
      <p data-testid="log-count">Log terekam: {{ telemetry.logs().length }}</p>
    </main>
  `,
})
export class AppComponent {
  readonly telemetry = inject(TelemetryService);
}
```

### Langkah 6 · Mengunci kontrak dengan Vitest 5

`kode/src/app/app.component.spec.ts` menguji format header `traceparent`, keberadaan `X-Correlation-Id`, dan redaksi NIK pada `FinCoreGlobalErrorHandler` di mode Zoneless.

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
import { ErrorHandler, provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { beforeEach, describe, expect, it } from 'vitest';
import { AppComponent } from './app.component';
import { FinCoreGlobalErrorHandler } from './core/global-error.handler';
import { TelemetryService } from './core/telemetry.service';
import { tracePropagationInterceptor } from './core/trace-propagation.interceptor';

describe('Modul 17 · Global ErrorHandler, PII Redaction & W3C Traceparent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [
        provideZonelessChangeDetection(),
        { provide: ErrorHandler, useClass: FinCoreGlobalErrorHandler },
        provideHttpClient(withInterceptors([tracePropagationInterceptor])),
        provideHttpClientTesting(),
      ],
    }).compileComponents();
  });

  it('menyuntikkan traceparent W3C + X-Correlation-Id dan menyensor NIK di ErrorHandler global', async () => {
    const http = TestBed.inject(HttpClient);
    const httpTesting = TestBed.inject(HttpTestingController);
    const errorHandler = TestBed.inject(ErrorHandler);
    const telemetry = TestBed.inject(TelemetryService);

    const reqPromise = firstValueFrom(http.get('/api/v1/health'));
    const req = httpTesting.expectOne('/api/v1/health');
    expect(req.request.headers.get('traceparent')).toMatch(
      /^00-[0-9a-f]{32}-[0-9a-f]{16}-01$/
    );
    expect(req.request.headers.get('X-Correlation-Id')).toMatch(/^fc-/);
    req.flush({ status: 'UP' });
    await reqPromise;
    httpTesting.verify();

    errorHandler.handleError(
      new Error('Timeout saat cek NIK 3171000000000001 ke core banking')
    );
    expect(telemetry.logs()).toHaveLength(1);
    expect(telemetry.logs()[0]!.redactedMessage).toContain('3171********0001');
    expect(telemetry.logs()[0]!.redactedMessage).not.toContain(
      '3171000000000001'
    );
  });
});
```

Perhatikan pula pemanggilan `httpTesting.verify()` di akhir pengujian: baris ini memastikan tidak ada request HTTP liar tanpa assertion yang tertinggal selama test berjalan. Selain itu, penggunaan `firstValueFrom` menggantikan callback `subscribe` sehingga test async lebih ringkas dan kegagalan langsung terdeteksi sebagai rejected promise di Vitest 5.

### Menjalankan dan menguji

Jalankan perintah berikut dari PowerShell (prasyarat: Node.js `>= 26` dan pnpm `>= 10`):

```powershell
cd .\03-angular\bagian-3-production-ready\17-error-handling-observability-dan-monitoring-web\kode
pnpm install
pnpm run build
pnpm run typecheck
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Keluaran yang diharapkan dari `pwsh -NoProfile -File .\uji.ps1`:

```text
=== Menguji Modul 17 Angular (ErrorHandler & OpenTelemetry Trace) ===
LULUS  [1/7] Node.js v26.x.x dan pnpm 10.x.x
LULUS  [2/7] kode/ (ng build, tsc --noEmit & ng test Vitest)
LULUS  [3/7] solusi/latihan-1..4 (typecheck & Vitest)
LULUS  [4/7] Header File: di semua berkas kode
LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL
LULUS  [6/7] Struktur kode/ & pnpm-lock.yaml lengkap
LULUS  [7/7] ErrorHandler, redaksi BR-04 & traceparent terverifikasi
SEMUA LULUS (7/7 pemeriksaan Modul 17 Angular).
```

---

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Upload **source maps privat** ke Sentry/APM saat CI build lalu hapus seluruh file `.map` dari image Nginx agar source code TypeScript tidak terbuka publik. Wajib aktifkan **allowlist origin** pada interceptor tracing dan pasang **redaction processor** berlapis di OpenTelemetry Collector (`otel.fincore.test`) sebagai jaring pengaman kedua kepatuhan `BR-04`.

Praktik standar tim FinCore di production:

1. **Allowlist origin propagasi trace.** Suntikkan `traceparent` dan `X-Correlation-Id` hanya untuk path relatif `/api/...` dan origin resmi `*.fincore.test` agar tidak memicu kegagalan CORS preflight atau kebocoran metadata ke domain luar.
2. **Pisahkan kanal kirim telemetri.** Kirim log/metrik lewat `navigator.sendBeacon` atau `fetch` murni di luar chain `HttpInterceptorFn` sehingga gangguan collector tidak memicu loop error rekursif.
3. **Ring buffer dan throttling.** Batasi ukuran log in-memory (misalnya 50 entri terakhir) dan deduplikasi exception identik dalam jendela waktu pendek agar satu bug render tidak menghabiskan kuota APM.
4. **Metadata kontekstual non-PII.** Lampirkan `service.name`, commit SHA rilis, environment, dan role generik (`TELLER_MAKER`/`SUPERVISOR_CHECKER`). Jika nominal transaksi ditampilkan di banner error lokal (bukan log eksternal), simpan integer Rupiah dan format lewat `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })`.
5. **Tampilkan `X-Correlation-Id` ke operator.** Sertakan kode referensi seperti `fc-8f21a904c312` pada banner kegagalan `5xx` agar helpdesk dan SRE langsung menemukan trace di Loki/Tempo tanpa menampilkan stack trace.
6. **Patuhi budget bundle `angular.json`.** Batas initial bundle ditetapkan `500kB` (warning) dan `1MB` (error); lazy load modul SDK sekunder dan matikan Session Replay pada halaman yang menampilkan PII.
7. **Sampling adaptif.** Gunakan head-based sampling rendah (5–10%) untuk request rutin sukses dan tail-based sampling 100% di OpenTelemetry Collector untuk status `5xx`, exception, atau latensi melampaui SLO.
8. **Sinkronkan konfigurasi CORS.** Pastikan `sourceMap: false` di artifact publik, sementara gateway Spring Boot mendaftarkan `traceparent` dan `X-Correlation-Id` di `Access-Control-Allow-Headers` serta `Access-Control-Expose-Headers`.

---

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Satu baris `console.error(httpError)` di dalam `ErrorHandler` tampak tidak berbahaya saat development, tetapi di production dapat membocorkan objek `HttpErrorResponse` utuh—termasuk URL ber-query string NIK dan header `Authorization`—ke log eksternal maupun DevTools cabang. Sanitasi payload selalu dilakukan sebelum logging atau pengiriman.

### 1. Membocorkan objek error mentah atau PII di `ErrorHandler`

**Kode salah:**

```ts
@Injectable()
export class UnsafeErrorHandler implements ErrorHandler {
  handleError(error: unknown): void {
    console.error('Fatal error:', error);
    void fetch('https://sentry.fincore.test/api/logs', {
      method: 'POST',
      body: JSON.stringify(error),
    });
  }
}
```

**Akibatnya:** `JSON.stringify(error)` gagal pada objek circular, menghilangkan properti non-enumerable `Error.message`, sekaligus berisiko mengekspor NIK dan header otentikasi ke log eksternal (`BR-04`).

**Kode benar:**

```ts
@Injectable()
export class SafeErrorHandler implements ErrorHandler {
  private readonly telemetry = inject(TelemetryService);

  handleError(error: unknown): void {
    this.telemetry.captureError(error);
  }
}
```

### 2. Menelan error secara senyap di RxJS

**Kode salah:**

```ts
this.http
  .post('/api/v1/approvals/approve', { txId })
  .pipe(catchError(() => EMPTY))
  .subscribe({
    next: () => this.showSuccess(),
    error: () => {},
  });
```

**Akibatnya:** Kegagalan `503`/`504` hilang dari `ErrorHandler` dan dashboard monitoring; tombol macet tanpa pesan sehingga teller menekan ulang berkali-kali.

**Kode benar:**

```ts
this.http.post('/api/v1/approvals/approve', { txId }).subscribe({
  next: () => this.showSuccess(),
  error: (err: unknown) => {
    this.telemetry.captureError(err);
    this.showRetryBanner('Gagal memproses persetujuan. Silakan coba kembali.');
  },
});
```

### 3. Menyuntikkan `traceparent` ke semua URL tanpa allowlist origin

**Kode salah:**

```ts
export const leakyTraceInterceptor: HttpInterceptorFn = (req, next) => {
  const { traceparent, correlationId } = inject(TelemetryService).createCorrelationHeaders();
  return next(
    req.clone({
      setHeaders: { traceparent, 'X-Correlation-Id': correlationId },
    })
  );
};
```

**Akibatnya:** Request ke CDN atau API pihak ketiga gagal CORS preflight `OPTIONS` dan membocorkan header korelasi internal ke luar sistem FinCore.

**Kode benar:**

```ts
const TRUSTED_ORIGINS = ['https://api.fincore.test'];

export const scopedTraceInterceptor: HttpInterceptorFn = (req, next) => {
  const isAllowed =
    req.url.startsWith('/api/') ||
    TRUSTED_ORIGINS.some((origin) => req.url.startsWith(origin));
  if (!isAllowed) {
    return next(req);
  }
  const { traceparent, correlationId } = inject(TelemetryService).createCorrelationHeaders();
  return next(
    req.clone({
      setHeaders: { traceparent, 'X-Correlation-Id': correlationId },
    })
  );
};
```

### 4. Memakai `Math.random()` dan mengirim query string ke metrik RUM

**Kode salah:**

```ts
const fakeTraceId = Math.random().toString(16).slice(2).padEnd(32, '0');
const metricPayload = {
  metric: 'INP',
  value: 145.67891,
  route: window.location.pathname + window.location.search, // /cif?nik=3171000000000001
};
```

**Akibatnya:** Kolisi `trace-id` menggabungkan span lintas pengguna, NIK masuk ke label Mimir/Prometheus, dan cardinality tinggi menjatuhkan server metrik.

**Kode benar:**

```ts
const headers = telemetry.createCorrelationHeaders(); // crypto.getRandomValues()
const metricPayload = {
  serviceName: 'fincore-portal',
  metric: 'INP',
  value: Number((145.67891).toFixed(3)),
  route: window.location.pathname.split('?')[0] || '/',
};
```

---

## Di dunia nyata

Pada **Bank Nusantara Digital** (fiktif), pukul 15.10 WIB saat puncak tutup buku RTGS di `portal.fincore.test`, seorang `SUPERVISOR_CHECKER` menyetujui batch koreksi jurnal maker-checker (`BR-01`) senilai integer `1250000000` (diformat dengan `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })` menjadi `Rp 1.250.000.000`). Setelah 30 detik, layar menampilkan `504 Gateway Timeout`.

Tanpa korelasi lintas layanan, tim frontend dan backend akan saling melempar tanggung jawab karena tidak ada pengenal tunggal untuk menyandingkan log browser dengan span microservice. Dengan arsitektur modul ini, alur triase berjalan dalam hitungan menit:

1. `tracePropagationInterceptor` telah menyematkan `traceparent: 00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01` dan `X-Correlation-Id: fc-9a3b71e204c1` pada request persetujuan.
2. `FinCoreGlobalErrorHandler` menangkap error `504` tersebut, menyensor pesan yang kebetulan memuat `NIK 3171000000000001` menjadi `3171********0001` (`BR-04`), lalu mengklasifikasikannya sebagai `FATAL` menuju collector `otel.fincore.test`.
3. Banner UI menampilkan kode referensi `fc-9a3b71e204c1` (transaksi aman dari duplikasi berkat `Idempotency-Key` `BR-03`).
4. SRE mencari `fc-9a3b71e204c1` di Grafana Loki (`otel-lgtm`), mengambil `traceId`, lalu membuka flame graph Tempo: terlihat Angular dan API Gateway selesai dalam `18 ms`, sedangkan service ledger Spring Boot tertahan `29.850 ms` akibat row lock tabel jurnal saat batch rekonsiliasi berjalan.
5. Audit kepatuhan keesokan harinya memastikan tidak ada NIK penuh, token `Bearer`, maupun query string sensitif di Loki, Sentry, atau label Mimir.

Pendekatan serupa juga melindungi performa harian: ketika perubahan validasi tabel 500 baris menaikkan `p75` `INP` pada route `/cif` dari `85 ms` menjadi `340 ms` khusus di perangkat cabang, dashboard RUM `otel-lgtm` menangkap regresi lebih awal sebelum memicu keluhan massal. Dengan mengaitkan perubahan `p75` INP terhadap metadata `app.version` (commit SHA rilis), tim dapat menentukan rilis mana yang menyebabkan lonjakan dan memutuskan rollback atau optimasi virtual scrolling secara berbasis data.

Di sisi kepatuhan perbankan, tim auditor internal dapat memverifikasi setiap kuartal bahwa pemisahan tanggung jawab berjalan benar: log error di Loki/Sentry hanya menyimpan referensi teknis (`correlationId`, `traceId`, status HTTP, dan pesan teredaksi), sedangkan catatan bisnis sensitif seperti siapa membuka NIK penuh (`BR-04`) dan siapa menyetujui transaksi (`BR-01`) tersimpan aman pada database audit immutable backend.

---

## Latihan

Seluruh latihan memiliki solusi referensi dan unit test Vitest 5 di `./solusi/latihan-1/` hingga `./solusi/latihan-4/`. Verifikasi masing-masing dengan `pnpm install`, `pnpm run typecheck`, dan `pnpm test` di folder terkait.

1. **`[Dasar]` Latihan 1 · Generator & Validator W3C `traceparent` (`solusi/latihan-1/`):**
   Implementasikan `buildW3cTraceparent(traceId, spanId)` dan `isValidW3cTraceparent(header)` di `src/traceparent.ts` untuk merakit dan memvalidasi format `00-<32hex>-<16hex>-0[01]`. Uji input valid maupun invalid di `test/traceparent.test.ts` (pengayaan: pertimbangkan juga menolak `traceId`/`spanId` seluruhnya nol).
   - *Kriteria selesai:* `pnpm run typecheck` dan `pnpm test` di `solusi/latihan-1/` lulus 100%, header dari `buildW3cTraceparent('a'.repeat(32), 'b'.repeat(16))` bernilai `true` pada `isValidW3cTraceparent`, dan `'invalid-trace'` bernilai `false`.

2. **`[Menengah]` Latihan 2 · Redaksi PII untuk Payload Telemetry `BR-04` (`solusi/latihan-2/`):**
   Bangun `sanitizeTelemetryPayload(raw)` di `src/telemetry-sanitizer.ts` untuk menyensor NIK 16 digit (`3171********0001`) sekaligus mengganti token `Bearer <token>` (termasuk JWT base64url bertitik) menjadi `Bearer [REDACTED]` secara case-insensitive.
   - *Kriteria selesai:* `pnpm run typecheck` dan `pnpm test` di `solusi/latihan-2/` lulus 100%, dan input `'Error 500 NIK 3171000000000001 Authorization: Bearer secret.jwt.token'` berubah tepat menjadi `'Error 500 NIK 3171********0001 Authorization: Bearer [REDACTED]'`.

3. **`[Menengah]` Latihan 3 · Klasifikator Keparahan Error Global (`solusi/latihan-3/`):**
   Rancang tipe `ErrorSeverity = 'WARN' | 'ERROR' | 'FATAL'` serta fungsi `classifyErrorSeverity(httpStatus?, isUnhandledException = false)` di `src/error-severity.ts`. Status `>= 500` atau unhandled exception menghasilkan `'FATAL'`, status `400–499` menghasilkan `'WARN'`, dan kasus lain menghasilkan `'ERROR'`.
   - *Kriteria selesai:* `pnpm run typecheck` dan `pnpm test` di `solusi/latihan-3/` lulus 100%, dengan `classifyErrorSeverity(503, false) === 'FATAL'`, `classifyErrorSeverity(undefined, true) === 'FATAL'`, dan `classifyErrorSeverity(404, false) === 'WARN'`.

4. **`[Tantangan]` Latihan 4 · Formatter Payload RUM Web Vitals (`solusi/latihan-4/`):**
   Implementasikan interface `WebVitalMetricPayload` dan fungsi `formatWebVitalMetric(metric, value, route)` di `src/rum-vitals.ts` untuk metrik `'INP' | 'LCP' | 'CLS'` dengan `serviceName: 'fincore-portal'`. Bulatkan `value` ke 3 angka desimal dan buang seluruh query string dari `route` (`route.split('?')[0] || '/'`).
   - *Kriteria selesai:* `pnpm run typecheck` dan `pnpm test` di `solusi/latihan-4/` lulus 100%, `formatWebVitalMetric('INP', 84.1234, '/cif?nik=3171000000000001')` mengembalikan `{ serviceName: 'fincore-portal', metric: 'INP', value: 84.123, route: '/cif' }`.

---

## Ringkasan

- Logs (Loki), metrics/RUM (Mimir), dan traces (Tempo) harus saling tertaut lewat `traceparent` dan `X-Correlation-Id` untuk mempercepat triase lintas browser dan Spring Boot.
- Di mode Zoneless Angular 22, `FinCoreGlobalErrorHandler` menangkap exception bertipe `unknown`, tidak melempar ulang error, dan tidak mengirim telemetri lewat `HttpClient` ber-interceptor yang sama.
- Gunakan Web Crypto API (`crypto.getRandomValues`) untuk membangun `trace-id` (32 hex) dan `span-id` (16 hex), serta batasi header tracing dengan allowlist origin `*.fincore.test`.
- Sensor NIK 16 digit (`BR-04`), token `Bearer`, dan query string URL sebelum data menyentuh Signal, `console`, atau jaringan; perkuat dengan redaction processor di OpenTelemetry Collector.
- Pantau `LCP`, `INP`, dan `CLS` pada persentil ke-75 (`p75`) dengan label `route` bersih tanpa query string untuk melindungi PII dan mencegah ledakan cardinality.
- Klasifikasikan `4xx` (`WARN`) terpisah dari `5xx` dan unhandled exception (`FATAL`) untuk mencegah alert fatigue.
- Refaktor pola legacy (`HTTP_INTERCEPTORS`, logging error mentah, `subscribe({ error: () => {} })`, dan `bypassSecurityTrustHtml`) menuju arsitektur fungsional yang teruji Vitest 5.

---

## Referensi resmi

- [Angular Docs · ErrorHandler API](https://angular.dev/api/core/ErrorHandler)
- [Angular Docs · HTTP Interceptors (`HttpInterceptorFn`)](https://angular.dev/guide/http/interceptors)
- [Angular Docs · Zoneless Change Detection](https://angular.dev/guide/zoneless)
- [W3C Trace Context Specification](https://www.w3.org/TR/trace-context/)
- [OpenTelemetry Documentation · Browser & JavaScript](https://opentelemetry.io/docs/languages/js/)
- [OWASP Logging Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html)
- [MDN Web Docs · `Crypto.getRandomValues`](https://developer.mozilla.org/en-US/docs/Web/API/Crypto/getRandomValues)
- [Vitest Documentation](https://vitest.dev/guide/)
- [UU No. 27 Tahun 2022 tentang Perlindungan Data Pribadi (JDIH BPK)](https://peraturan.bpk.go.id/Details/229798/uu-no-27-tahun-2022)

---

## Checkpoint capstone

- [x] Global `ErrorHandler` (redaksi NIK `BR-04`) dan propagasi `traceparent` + `X-Correlation-Id` terpasang di [Capstone FinCore Portal Milestone M3](../../capstone-fincore-portal/README.md).
- [ ] Header CORS (`Access-Control-Allow-Headers` dan `Access-Control-Expose-Headers`) untuk `traceparent` serta `X-Correlation-Id` terverifikasi terhadap `api.fincore.test`.
- [ ] Upload source maps privat, redaction processor OpenTelemetry Collector (`otel.fincore.test`), dan metrik RUM `INP`/`LCP`/`CLS` bebas query string terpasang di staging.

---

**Navigasi:** [← Modul 16: End-to-End Testing & CI Gates](../16-end-to-end-testing-visual-regression-dan-ci-gates/README.md) · [Bagian III: Production-Ready](../README.md) · [Modul 18: Arsitektur Folder & FSD →](../../bagian-4-arsitektur-skala-besar/18-arsitektur-folder-feature-sliced-design-dan-boundaries/README.md) · [Silabus](../../../SILABUS.md)
