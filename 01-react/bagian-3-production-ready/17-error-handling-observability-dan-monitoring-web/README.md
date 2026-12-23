# Modul 17 · Error handling, observability & monitoring web

> **Track:** React (TypeScript 7 · Vite 8) · **Bagian III:** Production-ready · **Level:** Menengah · **Estimasi:** ±4 jam
>
> **Prasyarat:** [Modul 16 · End-to-end testing, visual regression & CI gates](../16-end-to-end-testing-visual-regression-dan-ci-gates/README.md), [Error boundary](../../../05-lampiran/glosarium.md#error-boundary), [Traceparent](../../../05-lampiran/glosarium.md#traceparent), [Source map](../../../05-lampiran/glosarium.md#source-map), Node.js `>= 26`, dan pnpm `>= 10`

Satu exception kecil pada widget statistik antrean atau kegagalan parse payload API dapat menjatuhkan seluruh pohon komponen React menjadi **layar putih total** (White Screen of Death) apabila tidak dibatasi oleh Error Boundary. Di sisi lain, saat operator **AntreRapi Console** (`PT Antre Rapi Nusantara`) melaporkan error di browser pada tenant `salon-melati.antrerapi.test`, tim engineering membutuhkan stack trace asli melalui **hidden source maps**, pelacakan `unhandledrejection`, serta korelasi header **W3C `traceparent`** agar keluhan di UI terhubung langsung ke log API backend tanpa membocorkan data PII pelanggan (`BR-05`).

Modul ini membahas arsitektur isolasi kegagalan per widget menggunakan `react-error-boundary`, penangkapan error global dan `unhandledrejection` dengan redaksi PII sebelum telemetry dikirim keluar browser, konfigurasi **hidden source maps** di Vite 8, propagasi **OpenTelemetry Browser (`traceparent`)** bersama header multi-tenant `X-Tenant-Slug`, evaluasi **RUM Core Web Vitals** (`LCP`, `INP`, `CLS`), serta strategi migrasi dari pola legacy.

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda dapat:

1. **Mengisolasi** kegagalan render pada tiap widget menggunakan `ErrorBoundary` dari `react-error-boundary` beserta UI fallback aksesibel (`role="alert"`) dan tombol recovery (`resetErrorBoundary`) agar widget tetangga tetap interaktif.
2. **Menangkap** error sinkron dan Promise rejection asinkron melalui listener global `error` dan `unhandledrejection` dengan fungsi cleanup deterministik, lalu **menyensor** NIK, nomor telepon Indonesia, email, serta token `Bearer` sesuai batas privasi `BR-05` sebelum payload telemetry meninggalkan browser.
3. **Mengonfigurasi** **hidden source maps** (`build.sourcemap: 'hidden'`) di Vite 8 dan memverifikasi bahwa berkas `.js.map` terbentuk di `dist/assets/` sementara bundle `.js` publik bebas dari komentar `sourceMappingURL`.
4. **Menyuntikkan** header W3C `traceparent` (`00-<32hex>-<16hex>-01`) dan `X-Tenant-Slug` melalui helper HTTP terpusat serta **menguji** propagasi header tersebut menggunakan MSW 3 di Vitest 5.
5. **Mengevaluasi** sampel metrik **RUM Core Web Vitals** (`LCP`, `INP`, `CLS`) ke dalam tier `good`, `needs-improvement`, dan `poor` beserta pengelompokan batch sebelum dikirim ke collector OpenTelemetry.
6. **Men-debug** kesenjangan antara kegagalan yang tertangkap Error Boundary dan kegagalan yang luput dari React rendering pipeline sehingga tidak ada blind spot observability di lingkungan production.

---

## Konsep

### Masalah yang diselesaikan

Aplikasi frontend produksi tidak gagal dalam satu cara yang seragam. Pada konsol operasional multi-tenant seperti **AntreRapi Console**, meja resepsionis membuka daftar antrean aktif, kalender jadwal staf, slot layanan check-in, dan ringkasan omzet harian secara bersamaan. Tanpa batas kegagalan di level widget, satu payload tidak terduga pada widget antrean akan melempar exception saat fase render dan memaksa React 19 melakukan unmount pada seluruh pohon komponen di bawah root `<App />`. Resepsionis langsung melihat layar putih total dan kehilangan akses ke fitur lain yang sebenarnya tidak terdampak.

Masalah kedua muncul ketika tim menambahkan pelaporan error otomatis ke platform monitoring seperti Sentry atau collector OpenTelemetry. Pesan exception dan stack trace sering menyeret konteks mentah API atau form: NIK 16 digit, nomor telepon pelanggan, email, atau cuplikan header `Authorization: Bearer ...`. Mengirim payload mentah itu melanggar prinsip minimisasi data **UU PDP** (`BR-05`) dan mengubah sistem monitoring menjadi sumber kebocoran data persisten.

Masalah ketiga adalah jarak antara gejala browser dan akar masalah backend. Kode produksi di-minify dan di-bundle oleh Rolldown di Vite 8 sehingga stack trace hanya menunjukkan posisi acak seperti `a.js:1:48219`. Tanpa identitas trace bersama antara browser dan API server, tim frontend dan backend hanya menebak apakah kelambatan berasal dari parsing JSON di browser, jaringan outlet, atau query database backend.

Modul ini menyatukan empat pilar untuk menutup ketiga celah tersebut: isolasi render lewat [Error boundary](../../../05-lampiran/glosarium.md#error-boundary), penangkapan global plus redaksi PII untuk [Unhandled rejection](../../../05-lampiran/glosarium.md#unhandled-rejection) dan `window` error, simbolisasi aman dengan [Source map](../../../05-lampiran/glosarium.md#source-map) mode `hidden`, serta korelasi end-to-end menggunakan [Traceparent](../../../05-lampiran/glosarium.md#traceparent) dan [RUM](../../../05-lampiran/glosarium.md#rum).

### Model taksonomi kegagalan di aplikasi React 19

Sebelum memilih mekanisme penanganan, kita perlu memetakan di mana sebuah error dapat lahir di browser. Tidak semua exception melewati jalur yang sama di runtime JavaScript maupun React Fiber. Menyamakan semua error ke dalam satu `try/catch` atau satu `<ErrorBoundary>` di root justru menciptakan rasa aman palsu.

```mermaid
flowchart LR
    A["Sumber Error Browser"] --> B["Render / Constructor / Lifecycle React"]
    A --> C["Event Handler & Timer Sinkron"]
    A --> D["Promise Reject Tanpa .catch()"]
    A --> E["Request HTTP / Fetch API"]
    B --> F["ErrorBoundary Per Widget"]
    C --> G["try/catch Lokal atau window error"]
    D --> H["Listener Global unhandledrejection"]
    E --> I["HTTP Client Terpusat + traceparent"]
    F --> J["Redaksi PII BR-05 (UU PDP)"]
    G --> J
    H --> J
    J --> K["Telemetry Pipeline + Hidden Source Maps"]
    I --> L["Backend API & Grafana OTel"]
```

Diagram di atas memperlihatkan pemisahan tanggung jawab yang tegas:

- **Error fase render React:** terjadi ketika fungsi komponen melempar exception saat menghitung JSX, saat menjalankan hook sinkron, atau saat mengonstruksi instance child component. Jalur ini masuk ke `ErrorBoundary` terdekat di atas komponen tersebut.
- **Error event handler dan timer:** terjadi di dalam `onClick`, `onSubmit`, `setTimeout`, atau callback DOM non-React. Karena dieksekusi di luar fase render React Fiber, Error Boundary tidak akan menangkapnya. Kesalahan di event handler wajib ditangani dengan `try/catch` eksplisit untuk menampilkan umpan balik pengguna yang jelas, dan jaring pengaman terakhirnya adalah listener global `window.addEventListener('error', ...)`.
- **Error Promise asinkron (`unhandledrejection`):** terjadi ketika operasi `async/await` atau rantai `Promise` ditolak tanpa handler `.catch()`. Dalam event loop browser, rejection tersebut berakhir sebagai event `unhandledrejection` pada `window` sebelum sempat masuk ke Error Boundary (kecuali Anda secara sengaja melemparkannya kembali ke dalam render atau menggunakan API React 19 seperti `use()` bersama `<Suspense>` dan `ErrorBoundary`).
- **Error jaringan dan HTTP:** status `4xx` atau `5xx` bukan exception jaringan di `fetch()`; `fetch()` hanya reject saat koneksi terputus, DNS gagal, CORS diblokir, atau dibatalkan via `AbortController`. Karena itu, layer HTTP client harus memetakan status non-OK (termasuk format RFC 9457 `application/problem+json` bila tersedia), mempertahankan `traceparent`, dan menyerahkan error bisnis yang sudah bersih ke UI.

Dengan membedakan keempat kelas kegagalan ini sejak awal, kita tidak pernah bingung mengapa widget crash bisa ditangkap fallback UI sementara klik tombol yang gagal `JSON.parse` di dalam `onClick` tidak memicu `ErrorBoundary`.

### Cara kerja Error Boundary di React Fiber dan batasannya

Mengapa React 19 menjatuhkan seluruh aplikasi ketika terjadi satu exception render tanpa Error Boundary? Keputusan ini disengaja oleh tim React. Jika sebagian state internal pohon UI sudah korup karena render terhenti di tengah jalan, tetap menampilkan data lama di area yang sama jauh lebih berbahaya daripada berhenti. Pada aplikasi kasir atau antrean layanan, menampilkan angka tarif layanan Rp 75.000 yang tidak lagi sinkron dengan keranjang check-in atau tombol konfirmasi yang terputus dari state dapat memicu kesalahan operasional nyata.

Di balik layar, mesin rekonsiliasi **React Fiber** memproses pohon komponen sebagai unit kerja yang membentuk linked list. Ketika sebuah Fiber melempar exception saat fase render, React menghentikan pemrosesan cabang tersebut lalu berjalan naik (*unwind*) mencari Fiber induk terdekat yang memiliki kemampuan menangkap error (`getDerivedStateFromError` atau `componentDidCatch`). Bila batas itu tidak ditemukan hingga ke root, React me-unmount seluruh aplikasi dan mencetak pesan error ke console.

Menempatkan satu `<ErrorBoundary>` di sekitar `<App />` memang mencegah halaman benar-benar kosong karena pengguna masih melihat satu layar error umum. Namun dari sudut pandang ketahanan operasional (*fault isolation*), granulasi root-only terlalu kasar. Pendekatan yang jauh lebih sehat untuk dashboard operasional adalah **granulasi per widget atau per fitur independen**:

- **Widget Antrean (`QueueMonitorWidget`):** kegagalan parsing daftar antrean hanya mengganti area panel antrean menjadi banner `role="alert"` dengan tombol **Muat ulang widget Antrean**.
- **Widget Ringkasan Omzet (`RevenueSummaryWidget`):** tetap hidup dan menampilkan angka pendapatan harian sehingga manajemen outlet tetap dapat memantau operasional.
- **Mekanisme recovery (`resetErrorBoundary` dan `onReset`):** ketika pengguna menekan tombol muat ulang, `react-error-boundary` membersihkan state error internalnya dan memanggil callback `onReset`. Pada callback ini, komponen induk wajib membersihkan kondisi pemicu crash—misalnya me-reset flag lokal, membatalkan request lama, atau memicu refetch data terbaru. Jika kondisi pemicu tidak dibersihkan, React akan langsung melempar error yang sama saat render ulang.

Pemakaian `react-error-boundary` (versi `6.1.7` pada proyek pendamping modul ini) juga mempermudah aksesibilitas dan pemeliharaan dibanding menulis class component sendiri. Komponen fallback yang menerima `FallbackProps` dapat langsung me-render elemen semantik `<div role="alert">` sehingga pengguna screen reader segera mendapat pengumuman ketika sebuah panel mengalami gangguan tanpa perlu menebak perubahan visual di layar.

Satu catatan arsitektural penting: jangan menaruh logika bisnis berat atau efek samping jaringan yang rentan gagal di dalam komponen fallback itu sendiri. Fallback harus sekecil, semurni, dan seandal mungkin agar tidak menimbulkan cascading failure (*double fault*) yang justru memaksa error naik ke boundary di atasnya.

### Capture error global, redaksi PII, dan kepatuhan UU PDP (BR-05)

Error Boundary tidak menangkap `window` error di luar render maupun Promise rejection yang terlupa `.catch()`. Untuk menutup celah itu, aplikasi wajib memasang listener global satu kali di titik bootstrap (dan selalu mengembalikan fungsi cleanup agar tidak menimbulkan duplikasi listener saat React `StrictMode` menjalankan mount-unmount ganda di development atau saat pengujian di Vitest/jsdom).

Di dalam listener global `error` dan `unhandledrejection`, bentuk data yang datang bertipe tidak pasti (`unknown`). Sebuah kode pihak ketiga atau API wrapper bisa melempar `Error` standar, string mentah, objek JSON biasa, atau bahkan `undefined`. Karena itu, `buildErrorReport` menerima `error: unknown` dan melakukan normalisasi aman: bila `error instanceof Error` maka ambil `error.message`, selain itu ubah dengan `String(error)`. Hasil normalisasi tidak pernah dikirim mentah; ia selalu melewati pipeline **redaksi PII** (`redactSensitiveText`) sebelum objek `TelemetryErrorEvent` dibentuk.

Aturan bisnis `BR-05` pada AntreRapi menuntut seluruh telemetry bebas dari informasi yang dapat mengidentifikasi individu secara langsung maupun kredensial sesi. Pada implementasi modul ini, empat pola utama di-mask secara deterministik:

| Kategori sensitif | Pola deteksi | Pengganti aman | Risiko jika bocor ke monitoring |
|---|---|---|---|
| **NIK (16 digit)** | `/\b\d{16}\b/g` | `[NIK-DISENSOR]` | Pelanggaran langsung UU PDP; identitas kependudukan tersimpan permanen di log pihak ketiga. |
| **Nomor telepon Indonesia** | `/\b(?:\+62\|0)8\d{7,11}\b/g` | `[TELEPON-DISENSOR]` | Memungkinkan phishing atau penghubungan aktivitas booking dengan nomor pribadi pelanggan. |
| **Alamat email** | `/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g` | `[EMAIL-DISENSOR]` | Data kontak pribadi terekspos ke tim yang tidak membutuhkan akses operasional pelanggan. |
| **Token `Bearer`** | `/Bearer\s+[A-Za-z0-9._-]+/gi` | `Bearer [TOKEN-DISENSOR]` | Pengambilalihan sesi (account takeover) melalui replay token yang ditemukan di dashboard error. |

Ada trade-off penting pada redaksi berbasis regex di sisi client. Pertama, regex `NIK_PATTERN` (`\b\d{16}\b`) bisa memicu false positive pada nomor referensi 16 digit non-NIK; dalam observability, false positive redaksi jauh lebih aman daripada kebocoran NIK asli. Kedua, redaksi di browser hanya **lapisan pertahanan pertama**: Anda tetap wajib membatasi data dalam `new Error(...)`, menyensor header `Authorization` dan `Cookie` di collector server, dan tidak pernah me-log objek DTO pelanggan penuh ke console maupun breadcrumb tracker.

Field `tenantSlug` pada `TelemetryErrorEvent` (misalnya `salon-melati.antrerapi.test`) aman disertakan karena bukan data pribadi langsung, tetapi krusial untuk mendiagnosis apakah error hanya menimpa satu outlet atau lintas platform.

### Hidden source maps di Vite 8 dan pipeline simbolisasi produksi

Kode TypeScript dan JSX yang Anda tulis sangat nyaman dibaca saat development, tetapi pada build produksi Vite 8 (yang ditenagai bundler Rust **Rolldown**), seluruh modul di-minify, di-rename, dan digabung menjadi bundle di `dist/assets/*.js`. Tanpa [Source map](../../../05-lampiran/glosarium.md#source-map), laporan error dari browser hanya menyertakan nomor baris `1` dan nomor kolom puluhan ribu pada file ter-minify. Tim engineering akan menghabiskan waktu berjam-jam menebak komponen mana yang gagal.

Vite menyediakan beberapa mode `build.sourcemap`, dan memahami perbedaannya adalah kunci keamanan produksi:

| Nilai `build.sourcemap` | Menghasilkan `.js.map`? | Komentar `//# sourceMappingURL=...` di `.js`? | Kelayakan untuk production |
|---|---|---|---|
| `false` | Tidak | Tidak | Aman secara kerahasiaan, tetapi buta saat men-debug error produksi. |
| `true` | Ya | Ya (terbuka ke browser publik) | **Tidak disarankan** untuk aplikasi web privat; browser otomatis menautkan source code asli di tab Sources DevTools. |
| `'inline'` | Tertanam base64 di `.js` | Ya (di dalam file `.js`) | **Dilarang di production**; membengkakkan ukuran bundle dan langsung membocorkan kode sumber asli ke setiap pengunjung. |
| `'hidden'` | Ya | **Tidak** | **Standar production**: `.js.map` tetap dibuat untuk di-upload ke Sentry/OTel internal dari CI, lalu dihapus sebelum `dist/` di-deploy ke CDN publik. |

Dengan `sourcemap: 'hidden'`, file `dist/assets/*.js` yang diunduh browser tidak memuat komentar `sourceMappingURL`. Di CI/CD, tahap rilis mengunggah `*.js.map` ke server Sentry atau layanan simbolisasi privat sesuai release version, lalu menghapus `.js.map` dari artefak yang di-deploy ke CDN publik. Pemeriksaan ke-7 pada `uji.ps1` mengotomatisasi verifikasi kedua syarat ini sekaligus setelah `pnpm run build`.

### Propagasi W3C Trace Context (`traceparent`) dan OpenTelemetry Browser

Stack trace yang sudah disimbolisasi menjawab *di mana* kode frontend gagal, tetapi belum menjawab *apa yang terjadi di backend* ketika request itu diproses. Di sinilah standar [OpenTelemetry (OTel)](../../../05-lampiran/glosarium.md#opentelemetry) dan spesifikasi **W3C Trace Context** berperan melalui header HTTP `traceparent`.

```mermaid
sequenceDiagram
    participant U as Browser Operator
    participant C as tracedFetch (HTTP Client)
    participant B as API Backend (AntreRapi)
    participant O as OTel Collector / Grafana Tempo

    U->>C: Klik muat ulang antrean
    C->>C: Bangkitkan traceId (16 byte) & spanId (8 byte)
    C->>B: GET /v1/health + traceparent + X-Tenant-Slug
    B->>O: Kirim span backend dengan traceId yang sama
    B-->>C: HTTP 200 OK
    C-->>U: Render status terbaru
    Note over O: Error & latensi UI terkorelasi langsung ke log API
```

Format `traceparent` versi `00` terdiri dari empat segmen yang dipisahkan tanda hubung:

`00-<traceId>-<spanId>-<traceFlags>`

- **Versi (`00`):** 2 karakter heksadesimal huruf kecil yang menandakan versi spesifikasi W3C Trace Context saat ini.
- **`traceId` (32 karakter hex / 16 byte acak):** identitas unik untuk seluruh perjalanan satu transaksi atau interaksi lintas layanan (dari klik browser, API gateway, service booking, hingga database).
- **`spanId` (16 karakter hex / 8 byte acak):** identitas unik untuk satu segmen kerja (span) spesifik yang memulai request HTTP tersebut.
- **`traceFlags` (`01`):** 2 karakter hex yang pada nilai `01` menandakan request ini di-sample (`sampled`).

Di browser, pembangkitan byte acak wajib memakai `crypto.getRandomValues(new Uint8Array(byteCount))`—bukan `Math.random()`—agar entropi tinggi dan tidak terjadi tabrakan `traceId` antar-outlet. Selalu gunakan huruf kecil heksadesimal (`toString(16).padStart(2, '0')`) agar lolos validasi ketat collector OpenTelemetry.

Menyuntikkan `traceparent` di wrapper HTTP client (`tracedFetch`) juga menyatukan pengiriman `X-Tenant-Slug` (`BR-01`) sehingga trace di Grafana Tempo / profile `observability` pada [infra/docker-compose.yml](../../../infra/docker-compose.yml) (`grafana/otel-lgtm`) dapat difilter per tenant. Pastikan tim backend mengizinkan kedua header tersebut pada respons CORS `Access-Control-Allow-Headers` karena keduanya memicu [Preflight request](../../../05-lampiran/glosarium.md#preflight-request) `OPTIONS`.

### Real User Monitoring (RUM), Core Web Vitals, dan batching telemetry

Pengujian sintetis di CI menggunakan Lighthouse atau Playwright berjalan pada mesin cepat dengan jaringan stabil. Namun di lapangan, resepsionis outlet bisa membuka konsol AntreRapi menggunakan tablet kelas menengah dengan koneksi seluler yang fluktuatif. **Real User Monitoring (RUM)** mengumpulkan metrik performa nyata langsung dari browser pengguna agar tim dapat mengevaluasi Service Level Objective (SLO) pada persentil ke-75 (`p75`).

Tiga metrik [Core Web Vitals](../../../05-lampiran/glosarium.md#core-web-vitals) utama beserta ambang resminya adalah:

| Metrik | Mengukur apa | `good` | `needs-improvement` | `poor` | Dampak nyata di AntreRapi Console |
|---|---|---|---|---|---|
| **[LCP](../../../05-lampiran/glosarium.md#lcp)** (Largest Contentful Paint) | Waktu konten terbesar di atas lipatan layar selesai di-render | `<= 2500 ms` | `2501–4000 ms` | `> 4000 ms` | Operator harus menunggu lama saat membuka layar antrean pagi hari. |
| **[INP](../../../05-lampiran/glosarium.md#inp)** (Interaction to Next Paint) | Responsivitas interaksi (klik/ketik) hingga frame visual berikutnya tergambar | `<= 200 ms` | `201–500 ms` | `> 500 ms` | Tombol check-in terasa macet atau memicu double-click oleh staf kasir. |
| **[CLS](../../../05-lampiran/glosarium.md#cls)** (Cumulative Layout Shift) | Pergeseran posisi elemen visual yang tidak terduga selama pemuatan | `<= 0.1` | `0.11–0.25` | `> 0.25` | Staf salah menekan tombol batalkan booking karena banner atas baru muncul. |

Saat merancang pengumpulan RUM, jangan menembak satu request HTTP `POST` ke collector setiap kali satu metrik tercatat. Pada aplikasi sibuk, perilaku itu menciptakan badai request latar belakang yang bersaing dengan bandwidth API bisnis dan membebani server observability. Pola yang tepat adalah **in-memory batcher**: kumpulkan sampel `WebVitalSample` di dalam antrean lokal, lalu lakukan `flush()` secara periodik, saat batas ukuran batch tercapai, atau ketika pengguna berpindah/menyembunyikan tab (`visibilitychange` menuju `hidden`) memakai `navigator.sendBeacon` atau `fetch(..., { keepalive: true })`.

Perhatikan pula validasi domain pada fungsi penilai metrik. `rateWebVital` menolak nilai negatif, `NaN`, maupun `Infinity` dengan melempar error eksplisit. Data telemetry yang korup akibat kalkulasi selisih timestamp negatif akan merusak grafik rata-rata dan persentil di dashboard SLO bila tidak disaring di sumbernya.

### Legacy Bridge Note

Dalam codebase React lama yang masih Anda temui saat memelihara sistem internal atau melakukan migrasi bertahap, beberapa pola penanganan error dan keamanan observability berikut sering menimbulkan utang teknis serius:

1. **Class component `componentDidCatch` dan `getDerivedStateFromError` tanpa mekanisme recovery:** Codebase lama menulis ulang class boilerplate di setiap modul hanya untuk menyetel `{ hasError: true }`. Akibatnya, UI menampilkan teks error statis tanpa tombol retry atau `resetKeys`, sehingga pengguna selalu harus me-reload seluruh tab browser.

```tsx
// Pseudo-code legacy, tidak untuk dijalankan
class LegacyBoundary extends React.Component<Props, { hasError: boolean }> {
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch(error: Error) {
    window.alert(error.message);
  }
  render() {
    return this.state.hasError ? <p>Terjadi error.</p> : this.props.children;
  }
}
```

Dengan **`react-error-boundary`**, kita mengganti boilerplate class tersebut menjadi wrapper fungsional deklaratif (`WidgetErrorBoundary`) yang menyediakan `fallbackRender`, `onError`, `onReset`, dan `resetErrorBoundary` siap pakai serta terintegrasi rapi dengan TypeScript strict.

2. **Token autentikasi di `localStorage` dan `dangerouslySetInnerHTML` tanpa sanitasi:** Pada arsitektur SPA lama, token JWT sering disimpan di `localStorage` lalu secara tidak sengaja ikut disalin ke payload telemetry saat terjadi error. Bersamaan dengan itu, pesan error dari API yang di-render memakai `dangerouslySetInnerHTML` tanpa sanitasi DOMPurify membuka celah [XSS](../../../05-lampiran/glosarium.md#xss) tepat di halaman fallback error itu sendiri. Pada arsitektur modern, simpan sesi di `HttpOnly` cookie melalui BFF, render pesan error sebagai teks biasa JSX (otomatis di-escape React), dan wajib jalankan `redactSensitiveText` sebelum payload keluar ke error tracker.
3. **Pengujian error di Jest/Enzyme lama:** Di stack lama, pengujian Error Boundary sering memeriksa internal state class component (`wrapper.state('hasError')`) menggunakan Enzyme. Ketika bermigrasi ke React 19, Vitest 5, Testing Library, dan MSW 3, kita menguji perilaku dari sudut pandang pengguna dan batas jaringan nyata: memicu crash nyata di widget, memverifikasi `role="alert"` muncul sementara widget tetangga tetap tampil, menekan tombol retry untuk memastikan pemulihan, dan menangkap header `traceparent` asli di handler MSW 3.

---

## Praktik

Proyek pendamping di [`kode/`](kode/README.md) (`antrerapi-m17-observability`) mengimplementasikan seluruh alur observability Modul 17 menggunakan React `19.3.1`, `react-error-boundary` `6.1.7`, TypeScript `7.0.2`, Vite `8.4.2`, Vitest `5.1.2`, dan MSW `3.0.11`. Mari kita telusuri setiap berkas kunci secara berurutan.

### Langkah 1 · Konfigurasi hidden source maps dan test environment di Vite 8

Kita membuka `vite.config.ts` untuk memastikan build produksi selalu membuat file `.js.map` tersembunyi tanpa komentar `sourceMappingURL`, sekaligus menjalankan Vitest pada environment `jsdom` sehingga event global `window`, DOM, dan `ErrorBoundary` dapat diuji langsung.

```typescript
// File: vite.config.ts
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  build: {
    sourcemap: 'hidden',
  },
  test: {
    environment: 'jsdom',
    include: ['test/**/*.test.{ts,tsx}'],
  },
});
```

Perhatikan impor `defineConfig` dari `'vitest/config'`, bukan `'vite'`. Cara ini memastikan properti `test` mendapat type checking ketat bersama konfigurasi `build.sourcemap: 'hidden'`.

### Langkah 2 · Implementasi redaksi PII dan listener global error capture

Selanjutnya, kita membangun modul `src/observability/error-reporter.ts` yang menjadi satu-satunya pintu penyusunan objek `TelemetryErrorEvent`. Seluruh pesan error—baik dari Error Boundary, `window.onerror`, maupun `unhandledrejection`—dipastikan melewati `redactSensitiveText` sebelum callback `onReport` dipanggil.

```typescript
// File: src/observability/error-reporter.ts
export interface TelemetryErrorEvent {
  source: 'error-boundary' | 'window-error' | 'unhandledrejection';
  widgetName?: string;
  message: string;
  tenantSlug: string;
  traceparent?: string;
  timestampIso: string;
}

const NIK_PATTERN = /\b\d{16}\b/g;
const PHONE_PATTERN = /\b(?:\+62|0)8\d{7,11}\b/g;
const EMAIL_PATTERN = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
const BEARER_PATTERN = /Bearer\s+[A-Za-z0-9._-]+/gi;

export function redactSensitiveText(raw: string): string {
  return raw
    .replace(NIK_PATTERN, '[NIK-DISENSOR]')
    .replace(PHONE_PATTERN, '[TELEPON-DISENSOR]')
    .replace(EMAIL_PATTERN, '[EMAIL-DISENSOR]')
    .replace(BEARER_PATTERN, 'Bearer [TOKEN-DISENSOR]');
}

export function buildErrorReport({
  error,
  source,
  tenantSlug,
  widgetName,
  traceparent,
  now = () => new Date(),
}: {
  error: unknown;
  source: TelemetryErrorEvent['source'];
  tenantSlug: string;
  widgetName?: string;
  traceparent?: string;
  now?: () => Date;
}): TelemetryErrorEvent {
  const rawMessage = error instanceof Error ? error.message : String(error);
  return {
    source,
    ...(widgetName ? { widgetName } : {}),
    message: redactSensitiveText(rawMessage),
    tenantSlug,
    ...(traceparent ? { traceparent } : {}),
    timestampIso: now().toISOString(),
  };
}

export function installGlobalErrorCapture({
  tenantSlug,
  onReport,
}: {
  tenantSlug: string;
  onReport: (event: TelemetryErrorEvent) => void;
}): () => void {
  const handleWindowError = (event: ErrorEvent) => {
    onReport(
      buildErrorReport({
        error: event.error ?? event.message,
        source: 'window-error',
        tenantSlug,
      }),
    );
  };

  const handleRejection = (event: PromiseRejectionEvent) => {
    onReport(
      buildErrorReport({
        error: event.reason,
        source: 'unhandledrejection',
        tenantSlug,
      }),
    );
  };

  window.addEventListener('error', handleWindowError);
  window.addEventListener('unhandledrejection', handleRejection);

  return () => {
    window.removeEventListener('error', handleWindowError);
    window.removeEventListener('unhandledrejection', handleRejection);
  };
}
```

Perhatikan penggunaan parameter opsional `now = () => new Date()` pada `buildErrorReport`. Injeksi jam ini membuat pengujian timestamp di unit test tetap deterministik tanpa harus mengubah jam global bila tidak diperlukan. Selain itu, spread bersyarat `...(widgetName ? { widgetName } : {})` menjaga kompatibilitas penuh dengan opsi compiler TypeScript 7 `exactOptionalPropertyTypes: true` di `tsconfig.json`.

### Langkah 3 · Membungkus widget dengan `WidgetErrorBoundary`

Kita membuat komponen pembungkus tipis `src/components/widget-error-boundary.tsx` di atas `ErrorBoundary` dari `react-error-boundary`. Tujuannya adalah menyeragamkan UI fallback aksesibel, nama tombol pemulihan, dan pelaporan error tersensor di seluruh panel dashboard.

```tsx
// File: src/components/widget-error-boundary.tsx
import type { ReactNode } from 'react';
import { ErrorBoundary, type FallbackProps } from 'react-error-boundary';
import { buildErrorReport, type TelemetryErrorEvent } from '../observability/error-reporter.ts';

function WidgetFallback({
  widgetName,
  error,
  resetErrorBoundary,
}: FallbackProps & { widgetName: string }) {
  const safeMessage = error instanceof Error ? error.message : 'Terjadi gangguan pada widget.';
  return (
    <div role="alert" className="error-banner">
      <p>
        <strong>Widget {widgetName} mengalami gangguan:</strong> {safeMessage}
      </p>
      <button type="button" onClick={resetErrorBoundary}>
        Muat ulang widget {widgetName}
      </button>
    </div>
  );
}

export function WidgetErrorBoundary({
  widgetName,
  tenantSlug,
  onReport,
  onReset,
  children,
}: {
  widgetName: string;
  tenantSlug: string;
  onReport?: (event: TelemetryErrorEvent) => void;
  onReset?: () => void;
  children: ReactNode;
}) {
  return (
    <ErrorBoundary
      fallbackRender={(props) => <WidgetFallback {...props} widgetName={widgetName} />}
      onError={(error) => {
        onReport?.(
          buildErrorReport({
            error,
            source: 'error-boundary',
            tenantSlug,
            widgetName,
          }),
        );
      }}
      {...(onReset ? { onReset } : {})}
    >
      {children}
    </ErrorBoundary>
  );
}
```

Tiga detail penting di sini: `role="alert"` membuat screen reader segera membacakan gangguan saat widget gagal, `onError` memanggil `buildErrorReport` agar setiap laporan yang keluar dari boundary otomatis tersensor, dan penyebaran `{...(onReset ? { onReset } : {})}` sekali lagi mematuhi `exactOptionalPropertyTypes: true`.

### Langkah 4 · Propagasi header W3C `traceparent` di HTTP client

Modul `src/observability/traceparent.ts` bertugas membangkitkan header `traceparent` valid memakai `crypto.getRandomValues`, memvalidasi formatnya, dan menyuntikkannya bersama header `X-Tenant-Slug` ke setiap panggilan `fetch`.

```typescript
// File: src/observability/traceparent.ts
const TRACEPARENT_PATTERN = /^00-[0-9a-f]{32}-[0-9a-f]{16}-[0-9a-f]{2}$/;

function randomHex(byteCount: number): string {
  const bytes = new Uint8Array(byteCount);
  crypto.getRandomValues(bytes);
  let out = '';
  for (const b of bytes) {
    out += b.toString(16).padStart(2, '0');
  }
  return out;
}

export function createTraceparent(): string {
  const traceId = randomHex(16);
  const spanId = randomHex(8);
  return `00-${traceId}-${spanId}-01`;
}

export function isValidTraceparent(value: string): boolean {
  return TRACEPARENT_PATTERN.test(value);
}

export async function tracedFetch(
  url: string,
  {
    tenantSlug,
    traceparent = createTraceparent(),
    init = {},
  }: {
    tenantSlug: string;
    traceparent?: string;
    init?: RequestInit;
  },
): Promise<{ response: Response; traceparent: string }> {
  const headers = new Headers(init.headers);
  headers.set('traceparent', traceparent);
  headers.set('X-Tenant-Slug', tenantSlug);

  const response = await fetch(url, {
    ...init,
    headers,
  });

  return { response, traceparent };
}
```

Dengan mengembalikan `{ response, traceparent }`, pemanggil dapat menyimpan `traceparent` yang sama ke dalam `buildErrorReport` jika server mengembalikan respons `5xx` atau payload gagal di-parse, sehingga pesan error di UI langsung menyimpan ID trace untuk ditelusuri di Grafana Tempo.

### Langkah 5 · Klasifikasi metrik RUM Core Web Vitals

Modul `src/observability/rum-vitals.ts` membakukan ambang resmi Web Vitals (`LCP`, `INP`, `CLS`) dan memvalidasi bahwa nilai pengukuran adalah bilangan finit non-negatif sebelum diberi rating.

```typescript
// File: src/observability/rum-vitals.ts
export type WebVitalName = 'LCP' | 'INP' | 'CLS';
export type WebVitalRating = 'good' | 'needs-improvement' | 'poor';

export interface WebVitalSample {
  name: WebVitalName;
  value: number;
  rating: WebVitalRating;
  route: string;
}

const THRESHOLDS: Record<WebVitalName, readonly [number, number]> = {
  LCP: [2500, 4000],
  INP: [200, 500],
  CLS: [0.1, 0.25],
};

export function rateWebVital(name: WebVitalName, value: number): WebVitalRating {
  if (!Number.isFinite(value) || value < 0) {
    throw new Error(`Nilai metrik ${name} wajib angka >= 0.`);
  }
  const [goodLimit, poorLimit] = THRESHOLDS[name];
  if (value <= goodLimit) return 'good';
  if (value <= poorLimit) return 'needs-improvement';
  return 'poor';
}

export function createWebVitalSample(
  name: WebVitalName,
  value: number,
  route: string,
): WebVitalSample {
  return {
    name,
    value,
    rating: rateWebVital(name, value),
    route,
  };
}
```

### Langkah 6 · Merakit isolasi dua widget di `src/app.tsx`

Pada komponen utama `src/app.tsx`, kita menempatkan `WidgetErrorBoundary` secara terpisah pada widget antrean dan widget ringkasan omzet sehingga simulasi crash di widget antrean tidak memengaruhi widget omzet maupun daftar log telemetry tersensor.

```tsx
// File: src/app.tsx
import { useState } from 'react';
import { WidgetErrorBoundary } from './components/widget-error-boundary.tsx';
import type { TelemetryErrorEvent } from './observability/error-reporter.ts';

function QueueMonitorWidget({ shouldCrash }: { shouldCrash: boolean }) {
  if (shouldCrash) {
    throw new Error('Data antrean gagal di-parse oleh widget.');
  }
  return <p>Antrean aktif: 4 pelanggan menunggu di Salon Melati.</p>;
}

function RevenueSummaryWidget() {
  return <p>Ringkasan omzet hari ini tetap aktif: Rp 2.450.000.</p>;
}

export function App() {
  const [crashQueue, setCrashQueue] = useState(false);
  const [reports, setReports] = useState<readonly TelemetryErrorEvent[]>([]);
  const tenantSlug = 'salon-melati.antrerapi.test';

  return (
    <div className="app-shell">
      <header>
        <h1>AntreRapi Console · Modul 17 Error Handling &amp; Observability</h1>
      </header>
      <main className="app-shell">
        <section className="panel" aria-labelledby="queue-widget-heading">
          <h2 id="queue-widget-heading">Widget Antrean Terisolasi</h2>
          <div className="toolbar" style={{ marginBottom: '0.75rem' }}>
            <button type="button" onClick={() => setCrashQueue(true)}>
              Simulasikan Error Widget Antrean
            </button>
          </div>
          <WidgetErrorBoundary
            widgetName="Antrean"
            tenantSlug={tenantSlug}
            onReport={(evt) => setReports((prev) => [...prev, evt])}
            onReset={() => setCrashQueue(false)}
          >
            <QueueMonitorWidget shouldCrash={crashQueue} />
          </WidgetErrorBoundary>
        </section>

        <section className="panel" aria-labelledby="revenue-widget-heading">
          <h2 id="revenue-widget-heading">Widget Ringkasan Omzet</h2>
          <WidgetErrorBoundary widgetName="Omzet" tenantSlug={tenantSlug}>
            <RevenueSummaryWidget />
          </WidgetErrorBoundary>
        </section>

        <section className="panel" aria-labelledby="telemetry-heading">
          <h2 id="telemetry-heading">Log Telemetry Tersensor ({reports.length})</h2>
          <ul>
            {reports.map((rep, idx) => (
              <li key={`${rep.timestampIso}-${idx}`}>
                [{rep.source}] {rep.widgetName ?? 'global'}: {rep.message}
              </li>
            ))}
          </ul>
        </section>
      </main>
    </div>
  );
}
```

### Langkah 7 · Menguji isolasi error, redaksi PII, `traceparent` via MSW 3, dan RUM

Pengujian integrasi pada `test/observability.test.tsx` memverifikasi ketiga skenario utama sekaligus tanpa mocking palsu pada layer jaringan karena MSW 3 mengintersep `fetch` secara nyata di Node.js.

```tsx
// File: test/observability.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { App } from '../src/app.tsx';
import {
  buildErrorReport,
  installGlobalErrorCapture,
  type TelemetryErrorEvent,
} from '../src/observability/error-reporter.ts';
import { createWebVitalSample } from '../src/observability/rum-vitals.ts';
import {
  createTraceparent,
  isValidTraceparent,
  tracedFetch,
} from '../src/observability/traceparent.ts';

let lastTraceparent: string | null = null;
let lastTenantHeader: string | null = null;

const server = setupServer(
  http.get('https://api.antrerapi.test/v1/health', ({ request }) => {
    lastTraceparent = request.headers.get('traceparent');
    lastTenantHeader = request.headers.get('X-Tenant-Slug');
    return HttpResponse.json({ ok: true });
  }),
);

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => {
  server.resetHandlers();
  vi.restoreAllMocks();
  cleanup();
  lastTraceparent = null;
  lastTenantHeader = null;
});
afterAll(() => server.close());

describe('Modul 17 · Error Boundaries, PII Redaction, OTel traceparent & RUM', () => {
  it('mengisolasi crash satu widget tanpa merobohkan widget lain lalu pulih lewat tombol retry', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const user = userEvent.setup();
    render(<App />);

    expect(screen.getByText(/Ringkasan omzet hari ini tetap aktif/)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Simulasikan Error Widget Antrean' }));
    expect(screen.getByRole('alert').textContent).toContain('Widget Antrean mengalami gangguan');
    // Widget tetangga tetap hidup (bebas White Screen total)
    expect(screen.getByText(/Ringkasan omzet hari ini tetap aktif/)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Muat ulang widget Antrean' }));
    expect(screen.getByText(/Antrean aktif: 4 pelanggan/)).toBeTruthy();
  });

  it('menyensor PII (NIK, telepon, email, Bearer token) dan menangkap unhandledrejection global', () => {
    const report = buildErrorReport({
      error: new Error(
        'Gagal proses NIK 3171000000000001 telepon 081234568901 email ayu@antrerapi.test Bearer secret-jwt-123',
      ),
      source: 'unhandledrejection',
      tenantSlug: 'salon-melati.antrerapi.test',
    });

    expect(report.message).not.toContain('3171000000000001');
    expect(report.message).not.toContain('081234568901');
    expect(report.message).not.toContain('ayu@antrerapi.test');
    expect(report.message).not.toContain('secret-jwt-123');
    expect(report.message).toContain('[NIK-DISENSOR]');
    expect(report.message).toContain('[TELEPON-DISENSOR]');

    const captured: TelemetryErrorEvent[] = [];
    const uninstall = installGlobalErrorCapture({
      tenantSlug: 'salon-melati.antrerapi.test',
      onReport: (evt) => captured.push(evt),
    });

    const rejectionEvt = new Event('unhandledrejection') as Event & { reason?: unknown };
    Object.defineProperty(rejectionEvt, 'reason', {
      value: new Error('Timeout saat kontak 081299998888'),
    });
    window.dispatchEvent(rejectionEvt);
    uninstall();

    expect(captured).toHaveLength(1);
    expect(captured[0]?.message).toContain('[TELEPON-DISENSOR]');
  });

  it('menyuntikkan header W3C traceparent dan X-Tenant-Slug ke request API serta menilai RUM Core Web Vitals', async () => {
    const traceparent = createTraceparent();
    expect(isValidTraceparent(traceparent)).toBe(true);

    const result = await tracedFetch('https://api.antrerapi.test/v1/health', {
      tenantSlug: 'salon-melati.antrerapi.test',
      traceparent,
    });

    expect(result.response.status).toBe(200);
    expect(lastTraceparent).toBe(traceparent);
    expect(lastTenantHeader).toBe('salon-melati.antrerapi.test');

    expect(createWebVitalSample('LCP', 1800, '/bookings').rating).toBe('good');
    expect(createWebVitalSample('INP', 240, '/bookings').rating).toBe('needs-improvement');
    expect(createWebVitalSample('CLS', 0.3, '/bookings').rating).toBe('poor');
  });
});
```

### Menjalankan dan menguji

Jalankan perintah berikut di PowerShell dari direktori `kode/` untuk memasang dependensi, memeriksa tipe TypeScript, melakukan build produksi dengan hidden source maps, menjalankan pengujian Vitest, serta memverifikasi seluruh 7 pemeriksaan otomatis modul (termasuk keempat solusi latihan dan audit artefak `dist/assets/`):

```powershell
cd 01-react/bagian-3-production-ready/17-error-handling-observability-dan-monitoring-web/kode
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run build
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Keluaran yang diharapkan dari `pwsh -NoProfile -File .\uji.ps1`:

```text
=== Menguji Modul 17 React · Error Handling, Observability & Monitoring Web ===
LULUS  [1/7] Node.js v26.x.x dan pnpm 10.x.x
LULUS  [2/7] kode/ (tsc --noEmit, vite build & vitest run)
LULUS  [3/7] solusi/latihan-1..4 (tsc --noEmit & vitest run)
LULUS  [4/7] Header File: di semua berkas kode dan solusi
LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL
LULUS  [6/7] Struktur kode/, dokumentasi README, pnpm-lock.yaml & solusi/ lengkap
LULUS  [7/7] Build production dengan hidden source maps (.js.map tanpa sourceMappingURL) terverifikasi
SEMUA LULUS (7/7 pemeriksaan Modul 17 React).
```

---

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Aktifkan `build.sourcemap: 'hidden'`, unggah berkas `.js.map` hanya ke server Sentry atau collector observability internal di pipeline CI, lalu **hapus** seluruh `.js.map` sebelum artefak `dist/` di-deploy ke CDN publik. Tambahkan pula langkah CI yang gagal secara otomatis bila ditemukan string `sourceMappingURL` pada bundle `.js` mana pun.

Untuk menjaga observability tetap akurat, aman, dan hemat biaya di lingkungan operasional multi-tenant, terapkan konvensi berikut di seluruh repository frontend Anda:

- **Pasang Error Boundary pada batas fitur/widget yang independen:** Hindari hanya meletakkan satu boundary di root `<App />`. Tetapkan dua lapis: boundary per widget untuk mempertahankan operasional halaman (misalnya antrean vs ringkasan omzet) dan satu boundary root sebagai jaring pengaman terakhir untuk error shell navigasi.
- **Sensor PII di browser *dan* di collector (`defense in depth`):** Redaksi di `redactSensitiveText` wajib berjalan sebelum event meninggalkan browser (`BR-05`), namun server ingestion Sentry/OTel tetap harus dikonfigurasi memakai scrubbing rules sisi server agar data sensitif yang lolos dari pola regex client tetap tersaring sebelum disimpan.
- **Pusatkan injeksi `traceparent` di HTTP client:** Jangan pernah meminta setiap komponen membuat header `traceparent` atau `X-Tenant-Slug` secara manual. Bungkus `fetch` di satu modul transport sehingga konsistensi trace, pencatatan durasi, dan penanganan `AbortSignal` terjadi otomatis.
- **Pasang sampling dan rate limiting telemetry:** Pada insiden gangguan jaringan masif (misalnya penyedia internet mengalami outage), ribuan browser yang gagal bersamaan bisa mengirim jutaan event error dalam hitungan detik (*retry storm*). Terapkan deduplikasi pesan error per sesi, batas maksimum event per menit, dan sampling trace yang lebih rendah pada endpoint polling rutin.
- **Pisahkan log console development dari telemetry produksi:** Matikan `console.log` debug yang berisiko mencetak objek DTO lengkap di production, dan pastikan tampilan UI fallback selalu me-render teks JSX biasa tanpa `dangerouslySetInnerHTML`.
- **Format uang dan konteks bisnis secara aman:** Bila UI error atau ringkasan omzet menampilkan angka nominal Rupiah, simpan dan kirim nilai dalam integer Rupiah lalu format di layer tampilan memakai `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 })` agar bebas kesalahan floating-point.

---

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Mengaktifkan `sourcemap: true` di production membuat browser memuat komentar `//# sourceMappingURL=...` dan membocorkan seluruh struktur TypeScript asli beserta komentar bisnis internal ke siapa pun yang membuka tab Sources di DevTools.

### 1. Membiarkan `sourcemap: true` terbuka di CDN publik

```typescript
// Pseudo-code salah, tidak untuk dijalankan
export default defineConfig({
  build: {
    sourcemap: true, // Komentar sourceMappingURL ikut ter-deploy ke publik!
  },
});
```

**Akibatnya:** Pengunjung atau pihak tidak berwenang dapat mengunduh file `.js.map` langsung dari browser dan merekonstruksi struktur folder, nama variabel asli, serta komentar internal tim. **Perbaikannya:**

```typescript
// Kode benar: hasilkan .js.map tersembunyi untuk di-upload ke Sentry dari pipeline CI
export default defineConfig({
  build: {
    sourcemap: 'hidden',
  },
});
```

### 2. Mengirim objek `Error` mentah ke telemetry tanpa redaksi PII

```typescript
// Pseudo-code salah, tidak untuk dijalankan
window.addEventListener('unhandledrejection', (event) => {
  telemetry.captureException(event.reason); // Pesan error bisa membawa NIK/telepon/token!
});
```

**Akibatnya:** Nomor NIK, telepon pelanggan, email, atau token `Bearer` tercatat permanen di platform monitoring pihak ketiga dan melanggar kepatuhan UU PDP (`BR-05`). **Perbaikannya:**

```typescript
// Kode benar: normalkan & redaksi seluruh data sensitif sebelum payload dikirim
window.addEventListener('unhandledrejection', (event) => {
  const safeReport = buildErrorReport({
    error: event.reason,
    source: 'unhandledrejection',
    tenantSlug: 'salon-melati.antrerapi.test',
  });
  telemetry.send(safeReport);
});
```

### 3. Mengandalkan Error Boundary untuk menangkap error event handler atau Promise asinkron

```tsx
// Pseudo-code salah, tidak untuk dijalankan
function CheckInButton() {
  async function handleClick() {
    const res = await fetch('https://api.antrerapi.test/v1/check-in', { method: 'POST' });
    if (!res.ok) throw new Error('Check-in gagal diproses.'); // Tidak tertangkap ErrorBoundary!
  }
  return <button onClick={handleClick}>Check-in</button>;
}
```

**Akibatnya:** `ErrorBoundary` sama sekali tidak memunculkan UI fallback; exception berubah menjadi `unhandledrejection` sunyi dan staf resepsionis mengira klik tombol tidak berfungsi. **Perbaikannya:**

```tsx
// Kode benar: tangani error asinkron di event handler dan beri umpan balik aksesibel
function CheckInButton({ onError }: { onError: (message: string) => void }) {
  async function handleClick() {
    try {
      const { response } = await tracedFetch('https://api.antrerapi.test/v1/check-in', {
        tenantSlug: 'salon-melati.antrerapi.test',
        init: { method: 'POST' },
      });
      if (!response.ok) {
        onError('Check-in gagal diproses. Silakan coba lagi.');
      }
    } catch {
      onError('Koneksi ke server terputus. Periksa jaringan outlet.');
    }
  }
  return <button type="button" onClick={handleClick}>Check-in</button>;
}
```

### 4. Lupa membersihkan listener global atau lupa me-reset state penyebab crash

```tsx
// Pseudo-code salah, tidak untuk dijalankan
function TelemetryMount() {
  useEffect(() => {
    window.addEventListener('unhandledrejection', handleRejection);
    // Tanpa return cleanup: listener terduplikasi saat remount / StrictMode!
  }, []);
  return null;
}
```

**Akibatnya:** Satu Promise rejection dilaporkan berkali-kali setiap kali komponen di-mount ulang, menyebabkan inflasi alert palsu dan kebocoran memori. **Perbaikannya:** selalu kembalikan fungsi cleanup dari `installGlobalErrorCapture` di dalam `useEffect`, serta pastikan prop `onReset` pada `WidgetErrorBoundary` selalu membersihkan state pemicu error agar pengguna tidak terjebak dalam loop crash berulang saat menekan tombol muat ulang.

---

## Di dunia nyata

Bayangkan skenario sibuk Sabtu sore pada ekosistem **AntreRapi Console**, sebuah SaaS booking multi-tenant yang melayani jadwal staf, slot layanan, check-in, dan antrean untuk ratusan gerai seperti `salon-melati.antrerapi.test` dan `klinik-sehat.antrerapi.test`. Pada jam puncak pukul 14.00 WIB, sebuah pembaruan skema backend menambahkan status antrean baru yang belum diantisipasi parser pada widget monitor antrean di satu grup tenant.

Tanpa arsitektur modul ini, seluruh konsol kasir berubah menjadi layar putih total di puluhan meja resepsionis sekaligus. Namun dengan isolasi `WidgetErrorBoundary`, hanya panel monitor antrean yang berubah menjadi banner `role="alert"` dengan tombol **Muat ulang widget Antrean**. Panel jadwal staf, form check-in manual, dan widget ringkasan omzet harian—yang memformat integer Rupiah seperti `2450000` menjadi `Rp 2.450.000` melalui `Intl.NumberFormat('id-ID', ...)`—tetap berjalan normal sehingga transaksi layanan pelanggan tidak berhenti.

Pada detik yang sama, pipeline telemetry menangkap laporan error lengkap dengan `tenantSlug`, `source: 'error-boundary'`, dan `traceparent` dari request API terakhir. Di dashboard monitoring internal, seluruh nomor telepon dan NIK pelanggan yang kebetulan muncul dalam pesan gagal validasi sudah terganti `[TELEPON-DISENSOR]` dan `[NIK-DISENSOR]`. Berkat **hidden source maps** yang diunggah CI sebelum rilis, engineer on-call langsung melihat baris TypeScript tepat di file parser yang gagal dalam waktu kurang dari dua menit, lalu menelusuri `traceId` yang sama di Grafana Tempo untuk memastikan apakah backend ikut mengembalikan payload anomali. Waktu pemulihan (*Mean Time to Resolution* / MTTR) turun drastis tanpa mengorbankan privasi pelanggan UU PDP maupun membuka kode sumber ke publik.

---

## Latihan

Seluruh latihan beserta implementasi acuan dan unit/integration test berada di folder `solusi/latihan-1` sampai `solusi/latihan-4`:

1. **[Dasar]** Bangun komponen **`WidgetFallbackBoundary`** memakai `react-error-boundary` dengan tampilan fallback `role="alert"`, judul widget yang jelas, serta tombol pemulihan `Coba muat ulang` yang terhubung ke `resetErrorBoundary` dan `onReset` ([solusi/latihan-1/](solusi/latihan-1/README.md)).
   - *Kriteria selesai:* Pengujian di `test/widget-fallback-boundary.test.tsx` lulus: saat komponen anak melempar error, UI menampilkan `role="alert"` berisi pesan gangguan, lalu kembali me-render komponen sehat setelah tombol retry diklik.
2. **[Menengah]** Implementasikan **`redactErrorEvent`** untuk menyensor NIK 16 digit, nomor telepon Indonesia (`08...`/`+628...`), alamat email, token `Bearer`, serta menyensor properti opsional `authorizationHeader` menjadi `[DISENSOR]` (`BR-05`) ([solusi/latihan-2/](solusi/latihan-2/README.md)).
   - *Kriteria selesai:* Pengujian `pnpm test` lulus dan seluruh nilai sensitif pada pesan error serta `authorizationHeader` terganti placeholder sensor yang ditentukan tanpa menghilangkan `tenantSlug`.
3. **[Menengah]** Buat **`createTraceparentHeader`** berbasis `crypto.getRandomValues` dan **`fetchWithTraceparent`** untuk menyuntikkan header W3C `traceparent` pada request `GET` ke `https://api.antrerapi.test/v1/bookings` yang diverifikasi memakai MSW 3 ([solusi/latihan-3/](solusi/latihan-3/README.md)).
   - *Kriteria selesai:* Header yang dibangkitkan cocok dengan regex `^00-[0-9a-f]{32}-[0-9a-f]{16}-01$`, diterima utuh oleh handler MSW 3, dan `pnpm test` lulus dengan status HTTP `200`.
4. **[Tantangan]** Bangun **`evaluateWebVital`** untuk mengklasifikasikan metrik `LCP`, `INP`, dan `CLS` sesuai ambang resmi Web Vitals, serta **`createRumBatcher<T>()`** untuk mengumpulkan sampel metrik dan menguras antrean via `flush()` ([solusi/latihan-4/](solusi/latihan-4/README.md)).
   - *Kriteria selesai:* Klasifikasi `good`/`needs-improvement`/`poor` akurat untuk ketiga metrik, `flush()` pertama mengembalikan seluruh sampel yang direkam, dan `flush()` kedua mengembalikan array kosong (`length === 0`).

Untuk memeriksa satu latihan, masuk ke foldernya lalu jalankan `pnpm install --frozen-lockfile && pnpm run typecheck && pnpm test`.

---

## Ringkasan

- Error Boundary di React 19 menangkap exception fase render, constructor, dan lifecycle komponen anak; gunakan **`react-error-boundary`** per widget untuk mencegah layar putih total sekaligus menyediakan pemulihan via `resetErrorBoundary` dan `onReset`.
- Error pada event handler, timer, dan Promise asinkron tidak ditangkap Error Boundary; tangani kegagalan event handler dengan `try/catch` lokal dan pasang listener global `error` serta `unhandledrejection` lengkap dengan fungsi cleanup.
- Wajib terapkan **redaksi PII (`BR-05`)** terhadap NIK, nomor telepon, email, dan token `Bearer` sebelum payload error keluar dari browser untuk menjaga kepatuhan UU PDP.
- Gunakan **`build.sourcemap: 'hidden'`** di Vite 8 agar file `.js.map` tersedia untuk simbolisasi di Sentry/OTel internal dari CI, lalu hapus `.js.map` sebelum artefak `dist/` di-deploy ke CDN publik.
- Suntikkan header **W3C `traceparent`** (`00-<32hex>-<16hex>-01`) berbasis `crypto.getRandomValues` dan `X-Tenant-Slug` secara terpusat di HTTP client untuk mengorelasikan aktivitas browser langsung ke span API backend.
- Kumpulkan metrik **RUM Core Web Vitals** (`LCP`, `INP`, `CLS`) berdasarkan ambang resmi dan kirim secara batch untuk menjaga akurasi pantauan SLO tanpa membebani jaringan pengguna.
- Hindari anti-pattern legacy seperti class component `componentDidCatch` tanpa recovery, token di `localStorage`, `dangerouslySetInnerHTML` tanpa sanitasi pada UI fallback, dan `sourcemap: true` di produksi.

---

## Referensi resmi

- [React Documentation · Catching rendering errors with an error boundary](https://react.dev/reference/react/Component#catching-rendering-errors-with-an-error-boundary)
- [`react-error-boundary` Official Repository](https://github.com/bvaughn/react-error-boundary)
- [W3C Trace Context Specification (`traceparent`)](https://www.w3.org/TR/trace-context/)
- [OpenTelemetry Documentation · Browser Instrumentation](https://opentelemetry.io/docs/languages/js/getting-started/browser/)
- [web.dev · Core Web Vitals (`LCP`, `INP`, `CLS`)](https://web.dev/articles/vitals)
- [Vite Documentation · Build Options (`build.sourcemap`)](https://vite.dev/config/build-options#build-sourcemap)
- [OWASP Logging Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html)
- [UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi (JDIH BPK)](https://peraturan.bpk.go.id/Details/229798/uu-no-27-tahun-2022)
- [MSW Documentation · Node.js Integration](https://mswjs.io/docs/integrations/node)

---

## Checkpoint capstone

Terapkan modul ini ke [capstone AntreRapi Console](../../capstone-saas-booking-console/README.md) (Milestone M3):

- [ ] Setiap widget utama konsol (jadwal staf, slot layanan, check-in, daftar antrean, dan ringkasan omzet) dibungkus `WidgetErrorBoundary` dengan fallback `role="alert"` dan tombol pemulihan mandiri.
- [ ] Listener global `error` dan `unhandledrejection` terpasang satu kali di bootstrap aplikasi dengan fungsi cleanup dan melewati pipeline redaksi PII `BR-05`.
- [ ] Seluruh request API konsol melalui HTTP client terpusat yang menyuntikkan header `traceparent` W3C dan `X-Tenant-Slug`.
- [ ] Build produksi memakai `sourcemap: 'hidden'`, serta CI gate memverifikasi tidak ada string `sourceMappingURL` pada berkas `.js` publik di `dist/assets/`.
- [ ] Pengumpulan sampel RUM Core Web Vitals (`LCP`, `INP`, `CLS`) memakai evaluasi ambang standar dan batching sebelum dikirim ke collector OpenTelemetry.

---

← [16 · End-to-end testing, visual regression & CI gates](../16-end-to-end-testing-visual-regression-dan-ci-gates/README.md) · [Bagian III](../README.md) · [Silabus](../../../SILABUS.md) · [18 · Arsitektur folder, Feature-Sliced Design & boundaries](../../bagian-4-arsitektur-skala-besar/18-arsitektur-folder-feature-sliced-design-dan-boundaries/README.md) →
